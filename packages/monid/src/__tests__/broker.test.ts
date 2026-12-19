import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { HttpClient, HttpRequest, OutboundCall } from '@lifeos/contracts';
import { MonidClient } from '../client.js';
import { LookupBrokerImpl, ALLOWED_FIELDS } from '../broker.js';

// Response shapes follow docs/build-pack/00-context/02-sponsor-docs-digest.md §Monid
// (fixtures/monid/recorded/ does not exist yet — M02 is not running).

const nodeHttpClient: HttpClient = {
  async request(req: HttpRequest) {
    try {
      const init: RequestInit = { method: req.method, headers: req.headers };
      if (req.body !== undefined) init.body = req.body;
      const res = await fetch(req.url, init);
      const headers: Record<string, string> = {};
      res.headers.forEach((value, key) => {
        headers[key] = value;
      });
      return { ok: true, value: { status: res.status, headers, body: await res.text() } };
    } catch {
      return { ok: false, error: 'NETWORK' };
    }
  },
};

interface Script {
  runsCreated: Array<{ idempotencyKey: string | null; body: string }>;
  runStates: Record<string, string[]>;
  rateLimitOnce: boolean;
}

let server: Server;
let baseUrl: string;
let script: Script;

function runBody(runId: string, status: string, httpStatus: number, output: unknown): string {
  return JSON.stringify({
    runId,
    provider: 'shop',
    endpoint: 'search',
    status,
    output,
    providerResponse: { httpStatus },
    cost: { value: 0.001, currency: 'USD' },
    price: 0.002,
    createdAt: '2026-12-19T00:00:00Z',
    completedAt: '2026-12-19T00:00:01Z',
  });
}

const OFFER_OUTPUT = {
  items: [
    {
      title: 'Washer X200',
      price: { amountMinor: 64000, currency: 'USD' },
      delivery: { amountMinor: 6000, currency: 'USD' },
      seller: 'shop',
      condition: 'new',
      url: 'https://shop.invalid/x200',
      modelNumber: 'X200',
    },
  ],
};

beforeAll(async () => {
  server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += String(chunk);
    });
    req.on('end', () => {
      const send = (status: number, payload: object, extraHeaders: Record<string, string> = {}) => {
        res.writeHead(status, { 'content-type': 'application/json', ...extraHeaders });
        res.end(JSON.stringify(payload));
      };
      if (req.url === '/v1/run' && req.method === 'POST') {
        script.runsCreated.push({ idempotencyKey: req.headers['idempotency-key'] as string ?? null, body });
        if (script.rateLimitOnce) {
          script.rateLimitOnce = false;
          send(429, { code: 'RATE_LIMITED', message: 'slow down', errorCode: 'RATE_LIMITED' }, { 'retry-after': '0' });
          return;
        }
        const parsed = JSON.parse(body) as { endpoint?: string };
        if (parsed.endpoint === '/search-empty') {
          send(200, JSON.parse(runBody('run_empty', 'COMPLETED', 404, null)));
          return;
        }
        script.runStates['run_async'] = ['RUNNING'];
        send(202, { runId: 'run_async', status: 'READY', price: 0.002 });
        return;
      }
      if (req.url?.startsWith('/v1/runs/') && req.method === 'GET') {
        const states = script.runStates['run_async'] ?? [];
        if (states.length > 0 && states[0] === 'RUNNING') {
          script.runStates['run_async'] = [];
          send(200, JSON.parse(runBody('run_async', 'RUNNING', 0, null)));
          return;
        }
        send(200, JSON.parse(runBody('run_async', 'COMPLETED', 200, OFFER_OUTPUT)));
        return;
      }
      if (req.url === '/v1/wallet/balance') {
        send(200, { balance: 1, held: 0, topup: 0 });
        return;
      }
      send(404, { code: 'NOT_FOUND', message: 'unknown', errorCode: 'NOT_FOUND' });
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

function harness(key: string | null = 'monid_live_test', endpoints = { price: ['shop/search'] }) {
  script = { runsCreated: [], runStates: {}, rateLimitOnce: false };
  const receipts: OutboundCall[] = [];
  const client = new MonidClient(nodeHttpClient, baseUrl, async () => key, {
    sleep: () => Promise.resolve(),
  });
  const broker = new LookupBrokerImpl(client, {
    clock: () => new Date('2026-12-19T00:00:00.000Z'),
    writeReceipt: async (call) => {
      receipts.push(call);
    },
    endpoints,
  });
  return { client, broker, receipts };
}

const VAULT = `vault_${'0'.repeat(25)}A`;

describe('T23 no key', () => {
  it('returns not_set_up and makes no network call', async () => {
    const { broker, receipts } = harness(null);
    const result = await broker.run({
      kind: 'price',
      fields: { query: 'washer X200' },
      maxCostUsd: 0.002,
      vaultId: VAULT,
      idempotencyKey: 'k1',
    });
    expect(result.status).toBe('not_set_up');
    expect(script.runsCreated).toHaveLength(0);
    expect(receipts).toHaveLength(0);
  });
});

describe('T13 async run', () => {
  it('accepts 202, polls to completion, writes one receipt row', async () => {
    const { broker, receipts } = harness();
    const result = await broker.run({
      kind: 'price',
      fields: { query: 'washer X200', modelNumber: 'X200' },
      maxCostUsd: 0.002,
      vaultId: VAULT,
      idempotencyKey: 'k2',
    });
    expect(result.status).toBe('ok');
    expect(result.items).toHaveLength(1);
    expect(result.endpointUsed).toBe('shop/search');
    expect(receipts).toHaveLength(1);
    expect(receipts[0]?.destination).toBe('monid');
    expect(receipts[0]?.billedCostUsd).toBe(0.001);
    // Each endpoint is a distinct request with its own idempotency key.
    expect(script.runsCreated[0]?.idempotencyKey).toBe('k2:shop/search');
  });

  it('stamps the receipt with the caller purpose so watch caps accumulate', async () => {
    const { broker, receipts } = harness();
    const result = await broker.run({
      kind: 'price',
      fields: { query: 'washer X200' },
      maxCostUsd: 0.002,
      vaultId: VAULT,
      idempotencyKey: 'k2b',
      receiptPurpose: 'watch:watch_0000000000000000000000000A',
    });
    expect(result.status).toBe('ok');
    expect(receipts).toHaveLength(1);
    expect(receipts[0]?.purpose).toBe('watch:watch_0000000000000000000000000A');
  });
});

describe('T14 provider 404', () => {
  it('maps to no_result and tries the next endpoint', async () => {
    const { broker } = harness('monid_live_test', { price: ['shop/search-empty', 'shop/search'] });
    const result = await broker.run({
      kind: 'price',
      fields: { query: 'washer X200' },
      maxCostUsd: 0.002,
      vaultId: VAULT,
      idempotencyKey: 'k3',
    });
    expect(result.status).toBe('ok');
    expect(result.endpointUsed).toBe('shop/search');
    expect(script.runsCreated).toHaveLength(2);
  });
});

describe('T15 rate limit', () => {
  it('waits for Retry-After and retries once', async () => {
    const { broker } = harness();
    script.rateLimitOnce = true;
    const result = await broker.run({
      kind: 'price',
      fields: { query: 'washer X200' },
      maxCostUsd: 0.002,
      vaultId: VAULT,
      idempotencyKey: 'k4',
    });
    expect(result.status).toBe('ok');
    expect(script.runsCreated).toHaveLength(2);
  });
});

describe('T16 duplicate lookup', () => {
  it('a repeated lookup within the cache window triggers one run', async () => {
    const { broker } = harness();
    const req = {
      kind: 'price' as const,
      fields: { query: 'washer X200', modelNumber: 'X200' },
      maxCostUsd: 0.002,
      vaultId: VAULT,
    };
    const first = await broker.run({ ...req, idempotencyKey: 'k5' });
    const second = await broker.run({ ...req, idempotencyKey: 'k6' });
    expect(first.status).toBe('ok');
    expect(second.status).toBe('ok');
    expect(second.fromCache).toBe(true);
    expect(second.observedAt).toBe(first.observedAt);
    expect(script.runsCreated).toHaveLength(1);
  });
});

describe('T25 outbound inspection', () => {
  it('the broker rejects a request carrying a field outside the allow-list', async () => {
    const { broker, receipts } = harness();
    const result = await broker.run({
      kind: 'price',
      fields: { query: 'washer X200', amountMinor: 64000, ownerName: 'planted' },
      maxCostUsd: 0.002,
      vaultId: VAULT,
      idempotencyKey: 'k7',
    });
    expect(result.status).toBe('failed');
    expect(script.runsCreated).toHaveLength(0);
    expect(receipts).toHaveLength(0);
  });
});

describe('allow-list shape', () => {
  it('every lookup kind has an allow-list', () => {
    for (const kind of [
      'price',
      'shopping',
      'repair_shops',
      'trip_flights',
      'trip_hotels',
      'reviews',
      'sold_listings',
      'product_detail',
      'product_offers',
    ] as const) {
      expect(ALLOWED_FIELDS[kind]?.length).toBeGreaterThan(0);
    }
  });
});

describe('wallet', () => {
  it('reads the live balance', async () => {
    const { client } = harness();
    const balance = await client.walletBalance();
    expect(balance.ok).toBe(true);
    if (balance.ok) expect(balance.value.balance).toBe(1);
  });
});
