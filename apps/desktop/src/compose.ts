// Composition root for the desktop shell. Edited in M16 only.
// Real ports: the operating system's key store for secrets and vault keys,
// the store's Node driver for databases, the real model client, the real
// Monid broker and the real OCR client. Nothing is simulated.

import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import type { CoreRequest } from '@lifeos/app-core';
import { createLifeOs } from '@lifeos/app-core';
import type { OutboundCall, Ports, SecretName } from '@lifeos/contracts';
import { OutboundCallSchema } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { openVault, Repository } from '@lifeos/store';
import { ModelClient } from '@lifeos/model';
import { DraftingClient } from '@lifeos/model/drafts';
import { MessageReaderClient } from '@lifeos/model/read-message';
import { MonidClient, LookupBrokerImpl } from '@lifeos/monid';
import { OcrClient } from '@lifeos/ocr-client';
import { MacOsKeychainStore, secretStoreFor, detectSecretService } from '@lifeos/platform-desktop/node';

const MONID_BASE_URL = 'https://api.monid.ai';
const MODEL_BASE_URL = process.env['LIFEOS_MODEL_BASE_URL'] ?? 'https://api.openai.com';
const MODEL_NAME = process.env['LIFEOS_MODEL'] ?? 'gpt-4o-mini';
const OCR_WORKER_URL = 'http://127.0.0.1:8791';
const LOCAL_MODEL_BASE_URL = process.env['LOCAL_MODEL_BASE_URL'];
// Local reasoning models (Ollama) answer promptly only with reasoning off;
// the same setting the service host reads.
const REASONING_EFFORTS = ['none', 'low', 'medium', 'high'] as const;
const MODEL_REASONING_EFFORT = REASONING_EFFORTS.find((effort) => effort === process.env['OPENAI_REASONING_EFFORT']);
const EFFORT = MODEL_REASONING_EFFORT !== undefined ? { reasoningEffort: MODEL_REASONING_EFFORT } : {};

function httpClient(): Ports['httpClient'] {
  return {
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
  };
}

// Vault keys live in the OS key store, never beside the database.
function keychainKeyProvider(store: MacOsKeychainStore): Ports['keyProvider'] {
  const cache = new Map<string, Uint8Array>();
  const read = (vaultId: string): Uint8Array | null => {
    const hex = store.get('vault', vaultId);
    if (hex === null || hex.length !== 64) return null;
    const key = new Uint8Array(32);
    for (let i = 0; i < 32; i++) key[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return key;
  };
  return {
    async getVaultKey(vaultId: string) {
      const cached = cache.get(vaultId);
      if (cached) return { ok: true as const, value: cached };
      const key = read(vaultId);
      if (key === null) return { ok: false as const, error: 'NOT_FOUND' as const };
      cache.set(vaultId, key);
      return { ok: true as const, value: key };
    },
    async createVaultKey(vaultId: string) {
      const key = new Uint8Array(randomBytes(32));
      const hex = Array.from(key, (b) => b.toString(16).padStart(2, '0')).join('');
      store.set('vault', vaultId, hex);
      cache.set(vaultId, key);
      return key;
    },
    async deleteVaultKey(vaultId: string) {
      cache.delete(vaultId);
      store.delete('vault', vaultId);
    },
    async importVaultKey(vaultId: string, key: Uint8Array) {
      const cached = cache.get(vaultId);
      if (cached !== undefined && !cached.every((b, idx) => b === key[idx])) {
        throw new Error('vault already initialized with a different key');
      }
      const hex = Array.from(key, (b) => b.toString(16).padStart(2, '0')).join('');
      store.set('vault', vaultId, hex);
      cache.set(vaultId, key);
    },
  };
}

function keychainSecretStore(store: MacOsKeychainStore): Ports['secretStore'] {
  return {
    async has(name: SecretName) {
      return store.get('connection', name) !== null;
    },
    async get(name: SecretName) {
      return store.get('connection', name);
    },
    async set(name: SecretName, value: string) {
      store.set('connection', name, value);
    },
    async delete(name: SecretName) {
      store.delete('connection', name);
    },
  };
}

export interface DesktopComposition {
  handle(req: CoreRequest): ReturnType<ReturnType<typeof createLifeOs>['handle']>;
  // Thread event streams for the IPC event channel (Transport.subscribe on desktop).
  subscribe: ReturnType<typeof createLifeOs>['subscribe'];
  dispose(): Promise<void>;
}

export function composeDesktop(dataDir: string): DesktopComposition {
  mkdirSync(dataDir, { recursive: true });
  const store = secretStoreFor(process.platform);
  if (store === null || detectSecretService(process.platform) === 'missing') {
    // Linux without a secret service: the shell asks the owner for a
    // passphrase at first run. Nothing key-like is written in plain text.
    throw new Error('no operating-system secret service available');
  }
  const secrets = keychainSecretStore(store);
  const keyProvider = keychainKeyProvider(store);
  const dbFactory = new NodeDbFactory(dataDir);

  // Receipt rows land in the same vault repository the Receipt view reads.
  const writeReceipt = async (call: OutboundCall): Promise<void> => {
    const keyResult = await keyProvider.getVaultKey(call.vaultId);
    if (!keyResult.ok) return;
    const opened = await openVault(dbFactory, call.vaultId, keyResult.value, []);
    if (!opened.ok) return;
    const receipts = new Repository<OutboundCall>(opened.value.db, OutboundCallSchema, 'outbound-call', opened.value.key);
    await receipts.ensureTable();
    await receipts.create(call, { requestId: `receipt:${call.id}` });
  };

  const monid = new MonidClient(httpClient(), MONID_BASE_URL, () => secrets.get('MONID_API_KEY'));
  const broker = new LookupBrokerImpl(monid, {
    clock: () => new Date(),
    writeReceipt,
  });
  const ocrToken = process.env['LIFEOS_OCR_TOKEN'] ?? '';
  const ocr = new OcrClient(OCR_WORKER_URL, ocrToken);

  const ports: Ports = {
    clock: { now: () => new Date(), timezone: () => Intl.DateTimeFormat().resolvedOptions().timeZone },
    dbFactory,
    keyProvider,
    secretStore: secrets,
    httpClient: httpClient(),
    screenGenerator: {
      generate: async (input) => {
        // ModelClient reports its meta through onLog; capture the row for
        // this call so the receipt carries real numbers.
        let meta: { model: string; promptRevision: string; retries: number; ms: number } = {
          model: MODEL_NAME,
          promptRevision: 'm06-r1',
          retries: 0,
          ms: 0,
        };
        const metered = new ModelClient({
          httpClient: httpClient(),
          baseUrl: MODEL_BASE_URL,
          model: MODEL_NAME,
          secretStore: secrets,
          ...EFFORT,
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
          const reason =
            result.reason === 'validation_failed'
              ? 'invalid_twice'
              : result.reason === 'route_blocked'
                ? 'route_none'
                : result.reason === 'empty_reply'
                  ? 'invalid_twice'
                  : result.reason;
          return { fallback: true, reason };
        }
        return { fallback: false, program: result.program, meta };
      },
    },
    lookupBroker: broker,
    ocrClient: ocr,
    draftWriter: new DraftingClient({
      httpClient: httpClient(),
      secretStore: secrets,
      hosted: { baseUrl: MODEL_BASE_URL, model: process.env['OPENAI_DRAFT_MODEL'] ?? MODEL_NAME, ...EFFORT },
      ...(LOCAL_MODEL_BASE_URL !== undefined ? { local: { baseUrl: LOCAL_MODEL_BASE_URL, model: process.env['LOCAL_MODEL'] ?? MODEL_NAME, ...EFFORT } } : {}),
    }),
    // The chat thread's "Read a message" call: same endpoints as drafts (D-read-message).
    messageReader: new MessageReaderClient({
      httpClient: httpClient(),
      secretStore: secrets,
      hosted: { baseUrl: MODEL_BASE_URL, model: MODEL_NAME, ...EFFORT },
      ...(LOCAL_MODEL_BASE_URL !== undefined ? { local: { baseUrl: LOCAL_MODEL_BASE_URL, model: process.env['LOCAL_MODEL'] ?? MODEL_NAME, ...EFFORT } } : {}),
    }),
  };

  const lifeOs = createLifeOs(ports);
  return {
    handle: (req) => lifeOs.handle(req),
    subscribe: (context, threadId, cursor, onFrame) => lifeOs.subscribe(context, threadId, cursor, onFrame),
    dispose: () => lifeOs.dispose(),
  };
}
