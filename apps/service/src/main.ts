import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { FallbackReason, OutboundCall, Ports, SecretName } from '@lifeos/contracts';
import { OutboundCallSchema } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { openVault, Repository } from '@lifeos/store';
import { createLifeOs } from '@lifeos/app-core';
import { ModelClient } from '@lifeos/model';
import { MonidClient, LookupBrokerImpl } from '@lifeos/monid';
import { OcrClient } from '@lifeos/ocr-client';
import { Hono } from 'hono';
import { createServiceApp, serveOnLoopback } from './server.js';
import { runScreenPipeline } from './screen-pipeline.js';

// M16 wiring: the service host connects the real ports — model client, Monid
// broker, OCR worker — and intercepts the screen route with the
// case-description pipeline. Keys arrive only through the Connections screen
// or the owner-edited .env.local.

// Composition root for the service host. Edited in M09; afterwards only in M16 and M36.
// Environment variables are read only here, only in development (AGENTS.md §10.3).

const dataDir = process.env['DATA_DIR'] ?? join(homedir(), '.lifeos');
const port = Number.parseInt(process.env['SERVICE_PORT'] ?? '8787', 10);
const allowedOrigins = (process.env['ALLOWED_ORIGINS'] ?? 'http://localhost:5173').split(',');
const sessionToken = randomBytes(24).toString('hex');

const keys = new Map<string, Uint8Array>();
const secrets = new Map<string, string>();

const monidKey = process.env['MONID_API_KEY'];
if (monidKey !== undefined) secrets.set('MONID_API_KEY', monidKey);

// Vault keys persist per vault in the data directory (mode 0600), so a restart
// reopens existing databases instead of locking them behind a fresh key.
const keyFile = (vaultId: string) => {
  // Ids are validated here too: restore imports a key before reposFor runs.
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(vaultId)) throw new Error('invalid vault id');
  return join(dataDir, `vault-${vaultId}.key`);
};

const ports: Ports = {
  clock: { now: () => new Date(), timezone: () => Intl.DateTimeFormat().resolvedOptions().timeZone },
  dbFactory: new NodeDbFactory(dataDir),
  keyProvider: {
    async getVaultKey(vaultId: string) {
      const existing = keys.get(vaultId);
      if (existing) return { ok: true as const, value: existing };
      try {
        const raw = await readFile(keyFile(vaultId));
        if (raw.length !== 32) throw new Error('bad key length');
        const key = new Uint8Array(raw);
        keys.set(vaultId, key);
        return { ok: true as const, value: key };
      } catch {
        return { ok: false as const, error: 'NOT_FOUND' as const };
      }
    },
    async createVaultKey(vaultId: string) {
      const key = new Uint8Array(randomBytes(32));
      // Persist first: a key that exists only in memory must never open a vault.
      await mkdir(dataDir, { recursive: true });
      await writeFile(keyFile(vaultId), key, { mode: 0o600 });
      keys.set(vaultId, key);
      return key;
    },
    async deleteVaultKey(vaultId: string) {
      keys.delete(vaultId);
      await rm(keyFile(vaultId), { force: true });
    },
    async importVaultKey(vaultId: string, key: Uint8Array) {
      const cached = keys.get(vaultId);
      if (cached !== undefined && !cached.every((b, idx) => b === key[idx])) {
        // A read already opened this vault with another key: fail cleanly
        // instead of saving a key that cannot reopen the database.
        throw new Error('vault already initialized with a different key');
      }
      // Persist first, cache second: a failed write never strands the restore.
      await mkdir(dataDir, { recursive: true });
      await writeFile(keyFile(vaultId), key, { mode: 0o600 });
      keys.set(vaultId, key);
    },
  },
  secretStore: {
    async has(name: SecretName) {
      return secrets.has(name);
    },
    async get(name: SecretName) {
      return secrets.get(name) ?? null;
    },
    async set(name: SecretName, value: string) {
      secrets.set(name, value);
    },
    async delete(name: SecretName) {
      secrets.delete(name);
    },
  },
  httpClient: {
    async request(req) {
      try {
        const init: RequestInit = { method: req.method, headers: req.headers };
        if (req.body !== undefined) init.body = req.body;
        const res = await fetch(req.url, init);
        const headers: Record<string, string> = {};
        res.headers.forEach((value, key) => {
          headers[key] = value;
        });
        return { ok: true as const, value: { status: res.status, headers, body: await res.text() } };
      } catch {
        return { ok: false as const, error: 'NETWORK' as const };
      }
    },
  },
};

// Receipt rows land in the same vault repository the Receipt view reads.
const writeReceipt = async (call: OutboundCall): Promise<void> => {
  const keyResult = await ports.keyProvider.getVaultKey(call.vaultId);
  if (!keyResult.ok) return;
  const opened = await openVault(new NodeDbFactory(dataDir), call.vaultId, keyResult.value, []);
  if (!opened.ok) return;
  const receipts = new Repository<OutboundCall>(opened.value.db, OutboundCallSchema, 'outbound-call', opened.value.key);
  await receipts.ensureTable();
  await receipts.create(call, { requestId: `receipt:${call.id}` });
};

const MODEL_BASE_URL = process.env['OPENAI_BASE_URL'] ?? 'http://127.0.0.1:11434';
const MODEL_NAME = process.env['OPENAI_MODEL'] ?? 'lifeos-screen';
const MONID_BASE_URL = process.env['MONID_BASE_URL'] ?? 'https://api.monid.dev';
const OCR_WORKER_URL = process.env['OCR_WORKER_URL'] ?? 'http://127.0.0.1:8791';

const makeScreenGenerator = (): NonNullable<Ports['screenGenerator']> => ({
  generate: async (input) => {
    // ModelClient reports its meta through onLog; capture the row for this
    // call so the receipt carries real numbers.
    let meta = { model: MODEL_NAME, promptRevision: 'm06-r1', retries: 0, ms: 0 };
    const metered = new ModelClient({
      httpClient: ports.httpClient,
      baseUrl: MODEL_BASE_URL,
      model: MODEL_NAME,
      secretStore: ports.secretStore,
      onLog: (line) => {
        meta = { model: line.model, promptRevision: line.promptRevision, retries: line.retries, ms: line.ms };
      },
    });
    const group = input.group === 'core' || input.group === 'repair_or_replace' ? input.group : 'core';
    const result = await metered.generateScreen({
      caseDescription: input.caseDescription,
      group,
      route: input.route,
      expectedStances: input.expectedStances,
    });
    if (result.fallback) {
      // The contracts port and the model layer name fallback reasons
      // differently; map onto the port vocabulary here.
      const reason: FallbackReason =
        result.reason === 'validation_failed' || result.reason === 'empty_reply'
          ? 'invalid_twice'
          : result.reason === 'route_blocked'
            ? 'route_none'
            : result.reason;
      return { fallback: true, reason };
    }
    return { fallback: false, program: result.program, meta };
  },
});

const monid = new MonidClient(ports.httpClient, MONID_BASE_URL, () => ports.secretStore.get('MONID_API_KEY'));
const broker = new LookupBrokerImpl(monid, {
  clock: () => new Date(),
  writeReceipt,
});
const ocr = new OcrClient(OCR_WORKER_URL, process.env['LIFEOS_OCR_TOKEN'] ?? '');

ports.screenGenerator = makeScreenGenerator();
ports.lookupBroker = broker;
ports.ocrClient = ocr;

// The session token is handed to clients through a file only the owner can
// read. It is never printed or logged.
await mkdir(dataDir, { recursive: true });
await writeFile(join(dataDir, 'session-token'), sessionToken, { mode: 0o600 });

const inner = createServiceApp({ ports, sessionToken, allowedOrigins });

// The screen route is intercepted before app-core's stub: the outer app runs
// the case-description pipeline and only then the model. Auth matches the
// inner middleware exactly; every other route is forwarded untouched.
const pipelineCore = createLifeOs(ports);
const app = new Hono();
app.all('/v1/cases/:id/screen', async (c) => {
  const auth = c.req.header('authorization');
  if (auth !== `Bearer ${sessionToken}`) {
    return c.json(
      { success: false, data: null, error: { code: 'SCOPE_DENIED', message: 'bad session token', fields: {} }, meta: {} },
      401,
    );
  }
  const vaultId = c.req.header('x-vault-id') ?? '';
  const actorId = c.req.header('x-actor-id') ?? '';
  const requestId = c.req.header('x-request-id') ?? '';
  const envelope = await runScreenPipeline(pipelineCore, ports.screenGenerator, {
    method: 'POST',
    path: c.req.path,
    body: undefined,
    query: {},
    context: { actorId, vaultId, requestId },
  }, c.req.param('id'));
  return c.json(envelope, envelope.success ? 200 : 422);
});
app.all('*', (c) => inner.fetch(c.req.raw) as never);

const server = serveOnLoopback(app, port).on('listening', () => {
  process.stdout.write(`lifeos service listening on 127.0.0.1:${port}\n`);
});

// Close every vault database before exit so SQLite checkpoints its WAL and
// Windows releases the file locks.
let shuttingDown = false;
async function shutdown(): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  server.close();
  try {
    await Promise.all([inner.dispose(), pipelineCore.dispose()]);
  } catch (error) {
    process.stderr.write(`lifeos service: closing vaults failed: ${String(error)}\n`);
    process.exitCode = 1;
  }
  process.exit();
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => void shutdown());
