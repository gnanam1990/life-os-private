import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { Message, Ports, SecretName, ThreadStreamFrame } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { MessageReaderClient } from '@lifeos/model/read-message';
import { subscribeHttp } from '@lifeos/app-core/sse';
import { createServiceApp, serveOnLoopback, type ServiceApp } from '../server.js';
import { runScreenPipeline } from '../screen-pipeline.js';

// A chat thread end to end through the service host: HTTP routes, the SSE stream and the
// "Read a message" call against an OpenAI-compatible endpoint served inside the test.

const VAULT = `vault_${'0'.repeat(25)}H`;
const TOKEN = 'thread-test-token';

function listen(server: Server): Promise<string> {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (address === null || typeof address === 'string') throw new Error('no address');
      resolve(`http://127.0.0.1:${address.port}`);
    });
  });
}

const modelRequests: string[] = [];
const modelServer = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    modelRequests.push(body);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: '{"intent":"show_today","slotRefs":{},"replyText":"Here is what is still open."}' } }] }));
  });
});

let modelBase: string;
let base: string;
let server: Server;
let app: ServiceApp;
let dir: string;

function ports(dataDir: string): Ports {
  const keys = new Map<string, Uint8Array>();
  return {
    clock: { now: () => new Date(), timezone: () => 'UTC' },
    dbFactory: new NodeDbFactory(dataDir),
    keyProvider: {
      async getVaultKey(id: string) {
        const k = keys.get(id);
        return k ? { ok: true as const, value: k } : { ok: false as const, error: 'NOT_FOUND' as const };
      },
      async createVaultKey(id: string) {
        const k = crypto.getRandomValues(new Uint8Array(32));
        keys.set(id, k);
        return k;
      },
      async deleteVaultKey(id: string) {
        keys.delete(id);
      },
    },
    secretStore: { has: async (n: SecretName) => (void n, false), get: async () => null, set: async () => {}, delete: async () => {} },
    httpClient: {
      async request(r) {
        try {
          const res = await fetch(r.url, { method: r.method, headers: r.headers, ...(r.body !== undefined ? { body: r.body } : {}) });
          return { ok: true as const, value: { status: res.status, headers: {}, body: await res.text() } };
        } catch {
          return { ok: false as const, error: 'NETWORK' as const };
        }
      },
    },
  };
}

const headers = (extra: Record<string, string> = {}): Record<string, string> => ({
  authorization: `Bearer ${TOKEN}`,
  'content-type': 'application/json',
  'x-vault-id': VAULT,
  'x-actor-id': 'owner',
  'x-request-id': `r-${Math.random().toString(36).slice(2)}`,
  ...extra,
});

async function api<T>(method: string, path: string, body?: unknown, extra?: Record<string, string>): Promise<{ status: number; json: { success: boolean; data: T; error: { code: string } | null; meta: Record<string, unknown> } }> {
  const res = await fetch(`${base}${path}`, { method, headers: headers(extra), ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  return { status: res.status, json: (await res.json()) as never };
}

beforeAll(async () => {
  modelBase = await listen(modelServer);
  dir = join(tmpdir(), `lifeos-threads-http-${Date.now()}`);
  const p = ports(dir);
  await p.keyProvider.createVaultKey(VAULT);
  p.messageReader = new MessageReaderClient({ httpClient: p.httpClient, secretStore: p.secretStore, local: { baseUrl: modelBase, model: 'gemma4:e4b', reasoningEffort: 'none' } });
  app = createServiceApp({
    ports: p,
    sessionToken: TOKEN,
    allowedOrigins: [],
    coreOptions: { screen: (core, req, caseId) => runScreenPipeline(core, undefined, req, caseId) },
  });
  server = serveOnLoopback(app, 0);
  await new Promise<void>((resolve) => server.on('listening', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('no address');
  base = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await new Promise<void>((resolve) => modelServer.close(() => resolve()));
  await app.dispose();
  await rm(dir, { recursive: true, force: true });
});

function waitFor<T>(check: () => T | undefined, ms = 5000): Promise<T> {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = (): void => {
      const value = check();
      if (value !== undefined) return resolve(value);
      if (Date.now() - started > ms) return reject(new Error('timed out'));
      setTimeout(tick, 10);
    };
    tick();
  });
}

describe('chat thread over the service host', () => {
  it('posts a message and streams the reply part by part over SSE', async () => {
    await api('PATCH', '/v1/settings', { APP_CURRENCY: 'INR' });
    const ws = await api<{ id: string }>('POST', '/v1/workspaces', { template: 'home', name: 'Home', modelRoute: 'local' });
    const thread = await api<{ id: string }>('POST', '/v1/threads', { workspaceId: ws.json.data.id });
    expect(thread.status).toBe(200);
    const threadId = thread.json.data.id;

    const frames: ThreadStreamFrame[] = [];
    const close = subscribeHttp({
      baseUrl: base,
      path: `/v1/threads/${threadId}/events`,
      cursor: '0',
      headers: { authorization: `Bearer ${TOKEN}`, 'x-vault-id': VAULT, 'x-actor-id': 'owner' },
      onFrame: (f) => frames.push(f),
    });
    const posted = await api<{ replyId: string }>('POST', `/v1/threads/${threadId}/messages`, { text: 'sort out the thing from last week' });
    expect(posted.status).toBe(200);
    const done = await waitFor(() =>
      frames.find((f) => f.type === 'event' && f.event.kind === 'message.status' && f.event.messageId === posted.json.data.replyId),
    );
    close();
    expect(done.type === 'event' && done.event.payload).toEqual({ status: 'complete' });
    const added = frames.flatMap((f) => (f.type === 'event' && f.event.kind === 'part.added' ? [f.event.payload] : []));
    expect(added.map((p) => ('part' in p ? p.part.kind : ''))).toEqual(['step', 'line']);
    expect(modelRequests).toHaveLength(1);
    expect(JSON.parse(modelRequests[0]!).messages[1].content).toContain('sort out the thing from last week');

    const page = await api<{ messages: Message[] }>('GET', `/v1/threads/${threadId}/messages`);
    const reply = page.json.data.messages.at(-1)!;
    expect(reply.parts.find((p) => p.kind === 'line')).toMatchObject({ origin: 'model', text: 'Here is what is still open.' });
    const receipts = await api<{ purpose: string }[]>('GET', '/v1/receipts');
    expect(receipts.json.data.map((r) => r.purpose)).toEqual(['read_message']);

    // The poll route returns the same events as JSON.
    const poll = await api<{ frames: ThreadStreamFrame[] }>('GET', `/v1/threads/${threadId}/events?cursor=0`);
    expect(poll.json.data.frames.length).toBe(frames.filter((f) => f.type === 'event').length);
  });

  it('opens a case through the screen hook and answers an expired cursor with a reset', async () => {
    const ws = await api<{ id: string }>('POST', '/v1/workspaces', { template: 'home', name: 'Second', modelRoute: 'states_only' });
    const thread = await api<{ id: string }>('POST', '/v1/threads', { workspaceId: ws.json.data.id });
    const threadId = thread.json.data.id;
    await api('POST', `/v1/threads/${threadId}/messages`, { text: 'the washing machine is broken' });
    await app.core.idle();
    const page = await api<{ messages: Message[] }>('GET', `/v1/threads/${threadId}/messages`);
    const openui = page.json.data.messages.at(-1)!.parts.find((p) => p.kind === 'openui');
    expect(openui).toMatchObject({ kind: 'openui', fallback: 'generator_unavailable' });

    const res = await fetch(`${base}/v1/threads/${threadId}/events`, { headers: { ...headers(), accept: 'text/event-stream', 'last-event-id': '99999999' } });
    expect(res.headers.get('content-type')).toBe('text/event-stream');
    const reader = res.body!.getReader();
    const { value } = await reader.read();
    await reader.cancel();
    const text = new TextDecoder().decode(value);
    expect(text).toMatch(/^id: \d+\nevent: thread\ndata: \{"type":"reset","reason":"cursor_expired"/);

    const missing = await fetch(`${base}/v1/threads/thr_${'9'.repeat(26)}/events`, { headers: { ...headers(), accept: 'text/event-stream' } });
    expect(missing.status).toBe(422);
    expect(((await missing.json()) as { error: { code: string } }).error.code).toBe('NOT_FOUND');
  });
});
