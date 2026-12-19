import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { Ports, SecretName } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { createServiceApp, serveOnLoopback } from './server.js';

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

// The session token is handed to clients through a file only the owner can
// read. It is never printed or logged.
await mkdir(dataDir, { recursive: true });
await writeFile(join(dataDir, 'session-token'), sessionToken, { mode: 0o600 });

const app = createServiceApp({ ports, sessionToken, allowedOrigins });
serveOnLoopback(app, port).on('listening', () => {
  process.stdout.write(`lifeos service listening on 127.0.0.1:${port}\n`);
});
