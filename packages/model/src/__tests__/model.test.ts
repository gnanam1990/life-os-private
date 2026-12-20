import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CaseDescription, HttpRequest, HttpResponse } from '@lifeos/contracts';
import { CaseDescriptionSchema } from '@lifeos/contracts';
import { ModelClient, assertRouteAllows } from '../index.js';
import { createScreenGenerator } from '../screen-generator.js';

const CASE_ID = `case_${'1'.repeat(26)}`;
const WATCH_ID = `watch_${'2'.repeat(26)}`;
const OFFER_ID = `offer_${'3'.repeat(26)}`;
const SHOP_ID = `shop_${'4'.repeat(26)}`;
const EV_ID = `ev_${'5'.repeat(26)}`;

function caseDescription(): CaseDescription {
  return CaseDescriptionSchema.parse({
    case: {
      id: CASE_ID,
      type: 'repair_or_replace',
      market: 'IN',
      asset: { kind: 'washer', brand: 'brandx', model: 'w100' },
    },
    options: [
      { id: 'repair', state: 'fits' },
      { id: 'replace', state: 'shortfall' },
    ],
    watch: { id: WATCH_ID, state: 'active' },
    offers: [{ id: OFFER_ID, source: 'monid', match: 'exact', label: 'observed' }],
    shops: [{ id: SHOP_ID, rating_band: 'high' }],
    evidence: [{ id: EV_ID, kind: 'invoice', text: 'invoice for the washer', untrusted: false }],
    missing: [],
    locked: [],
    mirror: { status: 'ready' },
    advisor: { stance: 'repair' },
    challenger: { stance: 'wait' },
  });
}

const VALID_PROGRAM = `mirrorOp = Opinion("repair", ["Fix cost beats replacement"], ["${EV_ID}"])
advisorOp = Opinion("repair", ["Envelope intact"], [])
challengerOp = Opinion("wait", ["Price falling"], [])
columns = OpinionColumns(mirrorOp, advisorOp, challengerOp)
card = OfferCard("${OFFER_ID}")
bar = DecisionBar("${CASE_ID}", ["repair", "replace"])
root = Screen("Repair or replace", [columns, card, bar])
`;

function completionsBody(program: string) {
  return JSON.stringify({
    choices: [{ message: { role: 'assistant', content: program }, finish_reason: 'stop' }],
  });
}

class TestHttpServer {
  server!: Server;
  requests: { body: string; url: string; authorization?: string | undefined }[] = [];
  responder: (body: string) => { status: number; body: string } = () => ({
    status: 200,
    body: completionsBody(VALID_PROGRAM),
  });

  async start(): Promise<string> {
    this.server = createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        this.requests.push({ body, url: req.url ?? '', authorization: req.headers.authorization });
        const r = this.responder(body);
        res.writeHead(r.status, { 'content-type': 'application/json' });
        res.end(r.body);
      });
    });
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    const address = this.server.address();
    if (address === null || typeof address === 'string') throw new Error('no address');
    return `http://127.0.0.1:${address.port}`;
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }
}

const httpClient = {
  async request(req: HttpRequest): Promise<{ ok: true; value: HttpResponse } | { ok: false; error: 'TIMEOUT' | 'NETWORK' }> {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), req.timeoutMs);
    try {
      const res = await fetch(req.url, {
        method: req.method,
        headers: req.headers,
        ...(req.body !== undefined ? { body: req.body } : {}),
        signal: ac.signal,
      });
      return { ok: true, value: { status: res.status, headers: {}, body: await res.text() } };
    } catch {
      return { ok: false, error: 'NETWORK' };
    } finally {
      clearTimeout(timer);
    }
  },
};

function makeClient(baseUrl: string, key: string | null = 'test-key') {
  const receipts: { endpoint: string; fieldsSent: string[]; status?: string }[] = [];
  const logLines: Record<string, unknown>[] = [];
  const client = new ModelClient({
    httpClient,
    baseUrl,
    model: 'test-model',
    secretStore: {
      has: async () => key !== null,
      get: async () => key,
      set: async () => {},
      delete: async () => {},
    },
    onReceipt: (r) => receipts.push(r),
    onLog: (l) => logLines.push({ ...l }),
  });
  return { client, receipts, logLines };
}

const GROUP = 'repair_or_replace' as const;

let server: TestHttpServer;
let baseUrl: string;
beforeAll(async () => {
  server = new TestHttpServer();
  baseUrl = await server.start();
});
afterAll(async () => {
  await server.stop();
});

describe('T25: marker amounts never reach the model', () => {
  it('a case description carrying a planted marker amount cannot be built', () => {
    const bad = caseDescription() as Record<string, unknown>;
    (bad.evidence as unknown[]).push({
      id: EV_ID,
      kind: 'invoice',
      text: 'paid $640 for it',
      untrusted: false,
    });
    expect(() => CaseDescriptionSchema.parse(bad)).toThrow();
  });

  it('the request body carries no amounts', async () => {
    const { client, receipts } = makeClient(baseUrl);
    const before = server.requests.length;
    const result = await client.generateScreen({
      caseDescription: caseDescription(),
      group: GROUP,
      route: 'states_only',
    });
    expect(result.fallback).toBe(false);
    expect(server.requests.length).toBe(before + 1);
    const body = server.requests.at(-1)?.body ?? '';
    expect(body).not.toMatch(/[$€£₹¥]\s?\d|\b\d+\.\d{2}\b|\b\d+\s?(USD|EUR|INR)\b/i);
    expect(receipts.length).toBe(1);
    expect(receipts[0]?.fieldsSent).not.toContain('amountMinor');
  });
});

describe('validation pipeline through HTTP (T10, T11, T12)', () => {
  it('T10: prose before the program is filtered and the screen validates', async () => {
    server.responder = () => ({
      status: 200,
      body: completionsBody(`Here is your screen.\n${VALID_PROGRAM}`),
    });
    const { client } = makeClient(baseUrl);
    const result = await client.generateScreen({
      caseDescription: caseDescription(),
      group: GROUP,
      route: 'states_only',
    });
    expect(result.fallback).toBe(false);
  });

  it('T11: a cut-off reply retries once, then falls back with validation_failed', async () => {
    server.responder = () => ({
      status: 200,
      body: completionsBody(VALID_PROGRAM.slice(0, VALID_PROGRAM.length - 20)),
    });
    const { client } = makeClient(baseUrl);
    const before = server.requests.length;
    const result = await client.generateScreen({
      caseDescription: caseDescription(),
      group: GROUP,
      route: 'states_only',
    });
    expect(result.fallback).toBe(true);
    if (result.fallback) expect(result.reason).toBe('validation_failed');
    expect(server.requests.length).toBe(before + 2);
  });

  it('T12: an unknown component or ID falls back after one retry', async () => {
    server.responder = () => ({
      status: 200,
      body: completionsBody('x = NotAComponent("offer_zzz")\nroot = Screen("T", [x])\n'),
    });
    const { client } = makeClient(baseUrl);
    const result = await client.generateScreen({
      caseDescription: caseDescription(),
      group: GROUP,
      route: 'states_only',
    });
    expect(result.fallback).toBe(true);
    if (result.fallback) expect(result.reason).toBe('validation_failed');
  });

  it('a retry that fixes the errors passes', async () => {
    let calls = 0;
    server.responder = () => {
      calls += 1;
      return {
        status: 200,
        body: completionsBody(calls === 1 ? 'x = Broken("offer_zzz")\nroot = Screen("T", [x])\n' : VALID_PROGRAM),
      };
    };
    const { client, logLines } = makeClient(baseUrl);
    const result = await client.generateScreen({
      caseDescription: caseDescription(),
      group: GROUP,
      route: 'states_only',
    });
    expect(result.fallback).toBe(false);
    expect(logLines.at(-1)?.['retries']).toBe(1);
  });

  it('names the coded stances and allowed IDs, and a retry shows the model its rejected program', async () => {
    const broken = 'x = Broken("offer_zzz")\nroot = Screen("T", [x])\n';
    let calls = 0;
    server.responder = () => {
      calls += 1;
      return { status: 200, body: completionsBody(calls === 1 ? broken : VALID_PROGRAM) };
    };
    const { client } = makeClient(baseUrl);
    const before = server.requests.length;
    await client.generateScreen({ caseDescription: caseDescription(), group: GROUP, route: 'states_only' });
    const [first, second] = server.requests.slice(before).map((r) => JSON.parse(r.body) as { messages: { role: string; content: string }[] });
    const user = first?.messages[1]?.content ?? '';
    expect(user).toContain('copy them exactly: advisor "repair", challenger "wait"');
    expect(user).toContain(`"${OFFER_ID}"`);
    expect(user).toContain(`evidenceIds may only hold: "${EV_ID}"`);
    expect(second?.messages.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'user']);
    expect(second?.messages[2]?.content).toContain('Broken("offer_zzz")');
  });
});

describe('screen generator port', () => {
  // QA 0.1.0: board generations wrote no Receipt row; the port now reports each call it made.
  it('reports every model call it made, for the Receipt', async () => {
    server.responder = () => ({ status: 200, body: completionsBody(VALID_PROGRAM) });
    const generator = createScreenGenerator({
      httpClient,
      baseUrl,
      model: 'lifeos-screen',
      secretStore: { has: async () => true, get: async () => 'k', set: async () => {}, delete: async () => {} },
    });
    const result = await generator.generate({
      caseDescription: caseDescription(),
      group: 'core',
      allowedIds: [],
      expectedStances: { mirror: 'insufficient_history', advisor: 'repair', challenger: 'abstain' } as never,
      route: 'states_only',
    });
    expect(result.calls?.length).toBeGreaterThanOrEqual(1);
    expect(result.calls?.[0]).toMatchObject({ endpoint: `${baseUrl}/v1/chat/completions`, status: 'ok' });
    expect(JSON.stringify(result.calls)).not.toContain('Bearer');
  });
});

describe('endpoint states', () => {
  it('endpoint unreachable gives fallback endpoint_unreachable', async () => {
    server.responder = () => ({ status: 200, body: completionsBody(VALID_PROGRAM) });
    const dead = new ModelClient({
      httpClient,
      baseUrl: 'http://127.0.0.1:9',
      model: 'm',
      secretStore: { has: async () => true, get: async () => 'k', set: async () => {}, delete: async () => {} },
    });
    const result = await dead.generateScreen({
      caseDescription: caseDescription(),
      group: GROUP,
      route: 'states_only',
    });
    expect(result.fallback).toBe(true);
    if (result.fallback) expect(result.reason).toBe('endpoint_unreachable');
  });

  it('T23: no key gives not_set_up with no network call', async () => {
    const { client } = makeClient(baseUrl, null);
    const before = server.requests.length;
    const result = await client.generateScreen({
      caseDescription: caseDescription(),
      group: GROUP,
      route: 'states_only',
    });
    expect(result.fallback).toBe(true);
    if (result.fallback) expect(result.reason).toBe('not_set_up');
    expect(server.requests.length).toBe(before);
  });

  it('a model server on this device needs no key: the request goes without authorization', async () => {
    server.responder = () => ({ status: 200, body: completionsBody(VALID_PROGRAM) });
    const local = new ModelClient({
      httpClient,
      baseUrl,
      model: 'lifeos-screen',
      keyRequired: false,
      secretStore: { has: async () => false, get: async () => null, set: async () => {}, delete: async () => {} },
    });
    const before = server.requests.length;
    const result = await local.generateScreen({ caseDescription: caseDescription(), group: GROUP, route: 'states_only' });
    expect(result.fallback).toBe(false);
    expect(server.requests.length).toBe(before + 1);
    expect(server.requests.at(-1)?.authorization).toBeUndefined();
  });

  it('W17: a workspace with route none makes no request', async () => {
    const { client } = makeClient(baseUrl);
    const before = server.requests.length;
    const result = await client.generateScreen({
      caseDescription: caseDescription(),
      group: GROUP,
      route: 'none',
    });
    expect(result.fallback).toBe(true);
    if (result.fallback) expect(result.reason).toBe('route_blocked');
    expect(server.requests.length).toBe(before);
  });
});

describe('logging', () => {
  it('the log line contains no case content', async () => {
    server.responder = () => ({ status: 200, body: completionsBody(VALID_PROGRAM) });
    const { client, logLines } = makeClient(baseUrl);
    await client.generateScreen({ caseDescription: caseDescription(), group: GROUP, route: 'states_only' });
    expect(logLines.length).toBeGreaterThan(0);
    for (const line of logLines) {
      const keys = Object.keys(line).sort();
      expect(keys).toEqual(['model', 'ms', 'passed', 'promptRevision', 'retries']);
      expect(JSON.stringify(line)).not.toContain('washer');
    }
  });
});

describe('endpoint normalization and failure receipts', () => {
  it('a base URL ending in /v1 is not doubled', async () => {
    server.responder = () => ({ status: 200, body: completionsBody(VALID_PROGRAM) });
    const { client } = makeClient(`${baseUrl}/v1`);
    const result = await client.generateScreen({
      caseDescription: caseDescription(),
      group: GROUP,
      route: 'states_only',
    });
    expect(result.fallback).toBe(false);
    expect(server.requests.at(-1)?.url).toBe('/v1/chat/completions');
  });

  it('HTTP 200 with JSON null falls back instead of throwing', async () => {
    server.responder = () => ({ status: 200, body: 'null' });
    const { client } = makeClient(baseUrl);
    const result = await client.generateScreen({
      caseDescription: caseDescription(),
      group: GROUP,
      route: 'states_only',
    });
    expect(result.fallback).toBe(true);
  });

  it('a failed call still writes a receipt row', async () => {
    server.responder = () => ({ status: 200, body: 'null' });
    const { client, receipts } = makeClient(baseUrl);
    await client.generateScreen({ caseDescription: caseDescription(), group: GROUP, route: 'states_only' });
    expect(receipts.length).toBeGreaterThan(0);
    expect(receipts.at(-1)?.status).toBe('failed');
    expect(receipts.at(-1)?.endpoint.endsWith('/v1/chat/completions')).toBe(true);
  });
});

describe('reasoning effort for local thinking models', () => {
  function clientWith(reasoningEffort?: 'none' | 'low') {
    const receipts: { fieldsSent: string[] }[] = [];
    const client = new ModelClient({
      httpClient,
      baseUrl,
      model: 'test-model',
      secretStore: { has: async () => true, get: async () => 'test-key', set: async () => {}, delete: async () => {} },
      ...(reasoningEffort !== undefined ? { reasoningEffort } : {}),
      onReceipt: (r) => receipts.push(r),
    });
    return { client, receipts };
  }

  it('is not sent unless configured, so hosted endpoints see the same body as before', async () => {
    server.responder = () => ({ status: 200, body: completionsBody(VALID_PROGRAM) });
    const { client, receipts } = clientWith();
    await client.generateScreen({ caseDescription: caseDescription(), group: GROUP, route: 'local' });
    const body = JSON.parse(server.requests.at(-1)?.body ?? '{}') as Record<string, unknown>;
    expect('reasoning_effort' in body).toBe(false);
    expect(receipts.at(-1)?.fieldsSent).not.toContain('reasoning_effort');
  });

  it('is sent and receipted when configured', async () => {
    server.responder = () => ({ status: 200, body: completionsBody(VALID_PROGRAM) });
    const { client, receipts } = clientWith('none');
    const result = await client.generateScreen({ caseDescription: caseDescription(), group: GROUP, route: 'local' });
    expect(result.fallback).toBe(false);
    const body = JSON.parse(server.requests.at(-1)?.body ?? '{}') as Record<string, unknown>;
    expect(body['reasoning_effort']).toBe('none');
    expect(receipts.at(-1)?.fieldsSent).toContain('reasoning_effort');
  });
});

describe('assertRouteAllows', () => {
  it('none rejects everything', () => {
    expect(assertRouteAllows({ states: true }, 'none').ok).toBe(false);
  });
  it('states_only rejects free text', () => {
    expect(assertRouteAllows({ freeText: 'hello' }, 'states_only').ok).toBe(false);
    expect(assertRouteAllows({ states: true }, 'states_only').ok).toBe(true);
  });
  it('text_with_preview requires preview confirmation', () => {
    expect(assertRouteAllows({ freeText: 'hi', previewShown: false }, 'text_with_preview').ok).toBe(false);
    expect(assertRouteAllows({ freeText: 'hi', previewShown: true }, 'text_with_preview').ok).toBe(true);
  });
});
