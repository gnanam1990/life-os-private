import { createServer, type Server } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import type { HttpRequest, HttpResponse, Result, SecretName, SecretStore } from '@lifeos/contracts';
import { maskLeftoverNumbers, MessageReaderClient, normalizeReaderOutput, parseReaderContent, readerSystemPrompt } from '../read-message.js';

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

  it('a hosted endpoint on this device marked keyless reads without a key', async () => {
    server = new CompletionServer();
    const base = await server.start();
    const client = new MessageReaderClient({ httpClient, secretStore: secrets({}), hosted: { baseUrl: base, model: 'lifeos-read', keyRequired: false } });
    expect((await client.read({ maskedText: 'hello', slots: [], intents: INTENTS, route: 'text_with_preview' })).status).toBe('ok');
    expect(server.auth[0]).toBeUndefined();
  });

  it('refuses routes without text and missing endpoints', async () => {
    server = new CompletionServer();
    const base = await server.start();
    const client = new MessageReaderClient({ httpClient, secretStore: secrets({}), local: { baseUrl: base, model: 'm' } });
    expect(await client.read({ maskedText: 'x', slots: [], intents: INTENTS, route: 'states_only' })).toEqual({ status: 'route_denied' });
    expect(await client.read({ maskedText: 'x', slots: [], intents: INTENTS, route: 'text_with_preview' })).toEqual({ status: 'not_set_up' });
    expect(server.bodies).toHaveLength(0);
  });

  it('replaces a number the slot masker left before sending, and never sends the value', async () => {
    server = new CompletionServer();
    const base = await server.start();
    const client = new MessageReaderClient({ httpClient, secretStore: secrets({}), local: { baseUrl: base, model: 'm' } });
    const result = await client.read({ maskedText: 'the 8 kg one cost ₹4,500, not [slot_1]', slots: [{ token: '[slot_1]', kind: 'amount' }], intents: INTENTS, route: 'local' });
    expect(result.status).toBe('ok');
    const sent = server.bodies[0]!;
    expect(sent).not.toMatch(/4,500|4500|₹|\b8 kg/);
    expect(sent).toContain('the [number] kg one cost [number], not [slot_1]');
    expect(maskLeftoverNumbers('Rs.7,800, 55k and [slot_12].')).toBe('Rs.[number], [number] and [slot_12].');
  });

  it('repairs token brackets, drops values and unknown tokens, and fails a reply that still does not fit', async () => {
    const tokens = new Set(['[slot_1]']);
    expect(normalizeReaderOutput({ intent: 'Open_Case', slotRefs: { Amount: 'slot_1', price: '6500', other: '[slot_9]', list: ['[slot_1]'] }, replyText: 7, extra: true }, tokens)).toEqual({
      intent: 'open_case',
      slotRefs: { amount: '[slot_1]' },
    });
    server = new CompletionServer();
    const base = await server.start();
    const client = new MessageReaderClient({ httpClient, secretStore: secrets({}), local: { baseUrl: base, model: 'm' } });
    server.content = '{"intent":"open_case","slotRefs":{"amount":"slot_1"},"replyText":"I can open a case."}';
    expect(await client.read({ maskedText: 'quote [slot_1]', slots: [{ token: '[slot_1]', kind: 'amount' }], intents: INTENTS, route: 'local' })).toMatchObject({
      status: 'ok',
      output: { intent: 'open_case', slotRefs: { amount: '[slot_1]' } },
    });
    // An intent outside the list is not repaired: the call is reported failed, as the step is.
    server.content = '{"intent":"buy_it_now","slotRefs":{}}';
    expect((await client.read({ maskedText: 'x', slots: [], intents: INTENTS, route: 'local' })).status).toBe('failed');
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
