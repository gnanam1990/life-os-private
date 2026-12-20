import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { Message, Ports } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { createLifeOs } from '@lifeos/app-core';
import { MessageReaderClient } from '@lifeos/model/read-message';
import { liveModels } from './live-models.js';

// The "Read a message" call against the owner's real local model (Ollama). Runs only with
// LIVE=1 (`pnpm test:live`) and LOCAL_MODEL_BASE_URL set, for example
// LOCAL_MODEL_BASE_URL=http://127.0.0.1:11434 OPENAI_REASONING_EFFORT=none. It calls the model the app
// reads with (LOCAL_READER_MODEL, default lifeos-read); set LOCAL_READER_MODEL=gemma4:e4b to try another.

const LIVE = process.env['LIVE'] === '1';
const BASE = process.env['LOCAL_MODEL_BASE_URL'];
const MODEL = liveModels(process.env).reader;
const EFFORT = process.env['OPENAI_REASONING_EFFORT'] === 'none' ? ({ reasoningEffort: 'none' } as const) : {};
const VAULT = `vault_${'0'.repeat(25)}K`;

describe.skipIf(!LIVE || BASE === undefined)('Read a message, live local model', () => {
  it('reads an unclear message on a local route and keeps only a checked line', async () => {
    const keys = new Map<string, Uint8Array>();
    const httpClient: Ports['httpClient'] = {
      async request(r) {
        try {
          const res = await fetch(r.url, { method: r.method, headers: r.headers, ...(r.body !== undefined ? { body: r.body } : {}), signal: AbortSignal.timeout(r.timeoutMs) });
          return { ok: true as const, value: { status: res.status, headers: {}, body: await res.text() } };
        } catch {
          return { ok: false as const, error: 'NETWORK' as const };
        }
      },
    };
    const secretStore: Ports['secretStore'] = { has: async () => false, get: async () => null, set: async () => {}, delete: async () => {} };
    const ports: Ports = {
      clock: { now: () => new Date(), timezone: () => 'UTC' },
      dbFactory: new NodeDbFactory(join(tmpdir(), `lifeos-live-thread-${Date.now()}`)),
      keyProvider: {
        async getVaultKey(id) {
          const k = keys.get(id);
          return k ? { ok: true as const, value: k } : { ok: false as const, error: 'NOT_FOUND' as const };
        },
        async createVaultKey(id) {
          const k = crypto.getRandomValues(new Uint8Array(32));
          keys.set(id, k);
          return k;
        },
        async deleteVaultKey(id) {
          keys.delete(id);
        },
      },
      secretStore,
      httpClient,
      messageReader: new MessageReaderClient({ httpClient, secretStore, local: { baseUrl: BASE as string, model: MODEL, ...EFFORT }, timeoutMs: 60_000 }),
    };
    await ports.keyProvider.createVaultKey(VAULT);
    const core = createLifeOs(ports);
    const ctx = () => ({ actorId: 'owner', vaultId: VAULT, requestId: `live-${Math.random()}` });
    const ws = await core.handle({ method: 'POST', path: '/v1/workspaces', body: { template: 'home', name: 'Home', modelRoute: 'local' }, context: ctx() });
    const thread = await core.handle({ method: 'POST', path: '/v1/threads', body: { workspaceId: (ws.data as { id: string }).id }, context: ctx() });
    const threadId = (thread.data as { id: string }).id;
    const posted = await core.handle({ method: 'POST', path: `/v1/threads/${threadId}/messages`, body: { text: 'can you sort out that thing from last week' }, context: ctx() });
    await core.idle();
    const page = await core.handle({ method: 'GET', path: `/v1/threads/${threadId}/messages`, context: ctx() });
    const reply = (page.data as { messages: Message[] }).messages.find((m) => m.id === (posted.data as { replyId: string }).replyId)!;
    expect(reply.status).toBe('complete');
    const step = reply.parts.find((p) => p.kind === 'step');
    expect(step).toMatchObject({ label: 'reading_message', state: 'done' });
    for (const part of reply.parts) {
      if (part.kind === 'line' && part.origin === 'model') expect(part.text).not.toMatch(/\d/);
    }
    await core.dispose();
  }, 120_000);
});
