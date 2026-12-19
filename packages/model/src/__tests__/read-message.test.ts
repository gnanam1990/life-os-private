import { createServer, type Server } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import type { HttpRequest, HttpResponse, Result, SecretName, SecretStore } from '@lifeos/contracts';
import { MessageReaderClient, parseReaderContent, readerSystemPrompt } from '../read-message.js';

class CompletionServer {
  server!: Server;
  bodies: string[] = [];
  auth: (string | undefined)[] = [];
  status = 200;
  content = '{"intent":"show_today","slotRefs":{},"replyText":"Here is what is open."}';

  async start(): Promise<string> {
    this.server = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        this.bodies.push(body);
        this.auth.push(req.headers.authorization);
        res.writeHead(this.status, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ choices: [{ message: { content: this.content } }] }));
      });
    });
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    const address = this.server.address();
    if (address === null || typeof address === 'string') throw new Error('no address');
    return `http://127.0.0.1:${address.port}`;
  }

  stop(): Promise<void> {
    return new Promise((resolve) => this.server.close(() => resolve()));
  }
}

const httpClient = {
  async request(req: HttpRequest): Promise<Result<HttpResponse, 'TIMEOUT' | 'NETWORK'>> {
    try {
      const res = await fetch(req.url, { method: req.method, headers: req.headers, ...(req.body !== undefined ? { body: req.body } : {}) });
      return { ok: true, value: { status: res.status, headers: {}, body: await res.text() } };
    } catch {
      return { ok: false, error: 'NETWORK' };
    }
  },
};

function secrets(values: Partial<Record<SecretName, string>>): SecretStore {
  return { has: async (n) => values[n] !== undefined, get: async (n) => values[n] ?? null, set: async () => {}, delete: async () => {} };
}

const INTENTS = ['help', 'show_today', 'open_case'];
let server: CompletionServer | null = null;
afterEach(async () => {
  await server?.stop();
  server = null;
});

describe('MessageReaderClient', () => {
  it('sends masked text to the local endpoint without a key and returns the parsed JSON', async () => {
    server = new CompletionServer();
    const base = await server.start();
    const client = new MessageReaderClient({ httpClient, secretStore: secrets({}), local: { baseUrl: base, model: 'gemma4:e4b', reasoningEffort: 'none' } });
    const result = await client.read({ maskedText: 'sort the thing from [slot_1]', slots: [{ token: '[slot_1]', kind: 'date' }], intents: INTENTS, route: 'local' });
    expect(result).toMatchObject({ status: 'ok', output: { intent: 'show_today' }, endpoint: `${base}/v1/chat/completions` });
    const sent = JSON.parse(server.bodies[0]!) as { model: string; reasoning_effort: string; response_format: unknown; messages: { content: string }[] };
    expect(sent).toMatchObject({ model: 'gemma4:e4b', reasoning_effort: 'none', response_format: { type: 'json_object' } });
    expect(sent.messages[1]!.content).toContain('[slot_1] is a date');
    expect(server.auth[0]).toBeUndefined();
  });

  it('uses the hosted key on text_with_preview and is not set up without it', async () => {
    server = new CompletionServer();
    const base = await server.start();
    const without = new MessageReaderClient({ httpClient, secretStore: secrets({}), hosted: { baseUrl: base, model: 'm' } });
    expect(await without.read({ maskedText: 'hello', slots: [], intents: INTENTS, route: 'text_with_preview' })).toEqual({ status: 'not_set_up' });
    const withKey = new MessageReaderClient({ httpClient, secretStore: secrets({ OPENAI_API_KEY: 'k' }), hosted: { baseUrl: base, model: 'm' } });
    expect((await withKey.read({ maskedText: 'hello', slots: [], intents: INTENTS, route: 'text_with_preview' })).status).toBe('ok');
    expect(server.auth[0]).toBe('Bearer k');
  });

  it('refuses routes without text, missing endpoints and text that still holds a value', async () => {
    server = new CompletionServer();
    const base = await server.start();
    const client = new MessageReaderClient({ httpClient, secretStore: secrets({}), local: { baseUrl: base, model: 'm' } });
    expect(await client.read({ maskedText: 'x', slots: [], intents: INTENTS, route: 'states_only' })).toEqual({ status: 'route_denied' });
    expect(await client.read({ maskedText: 'x', slots: [], intents: INTENTS, route: 'text_with_preview' })).toEqual({ status: 'not_set_up' });
    expect((await client.read({ maskedText: 'it cost 4500', slots: [], intents: INTENTS, route: 'local' })).status).toBe('failed');
    expect(server.bodies).toHaveLength(0);
  });

  it('reports a failed call on a bad status or a reply that is not JSON', async () => {
    server = new CompletionServer();
    const base = await server.start();
    const client = new MessageReaderClient({ httpClient, secretStore: secrets({}), local: { baseUrl: base, model: 'm' } });
    server.content = 'I think you want today';
    expect((await client.read({ maskedText: 'x', slots: [], intents: INTENTS, route: 'local' })).status).toBe('failed');
    server.status = 500;
    expect((await client.read({ maskedText: 'x', slots: [], intents: INTENTS, route: 'local' })).status).toBe('failed');
    const unreachable = new MessageReaderClient({ httpClient, secretStore: secrets({}), local: { baseUrl: 'http://127.0.0.1:1', model: 'm' } });
    expect((await unreachable.read({ maskedText: 'x', slots: [], intents: INTENTS, route: 'local' })).status).toBe('failed');
  });

  it('parses fenced JSON and lists the intents in the prompt', () => {
    expect(parseReaderContent('```json\n{"intent":"help","slotRefs":{}}\n```')).toEqual({ intent: 'help', slotRefs: {} });
    expect(parseReaderContent('{broken')).toBeNull();
    expect(parseReaderContent('{"a": }')).toBeNull();
    expect(readerSystemPrompt(INTENTS)).toContain('"open_case"');
  });
});
