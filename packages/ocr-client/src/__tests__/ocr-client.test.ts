import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { OcrClient } from '../index.js';

const READING = {
  fields: {
    modelNumber: {
      text: 'WX-1000-AB',
      region: { page: 1, x: 0, y: 1, w: 10, h: 1 },
      confidence: 0.98,
      perChar: [0.99, 0.99, 0.99, 0.9, 0.99, 0.99, 0.99, 0.99, 0.99, 0.99],
    },
    amountPaid: {
      text: '64000.00',
      region: { page: 1, x: 0, y: 3, w: 8, h: 1 },
      confidence: 0.72,
      perChar: [0.9, 0.9, 0.4, 0.9, 0.9, 0.9, 0.9, 0.9],
    },
  },
};

describe('OcrClient', () => {
  let server: ReturnType<typeof createServer>;
  let baseUrl = '';
  let mode: 'ok' | 'bad' = 'ok';
  let lastAuth: string | null = null;

  beforeAll(async () => {
    server = createServer((req, res) => {
      lastAuth = req.headers['authorization'] ?? null;
      if (mode === 'bad') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ wrong: true }));
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(READING));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('returns a validated reading and sends the worker token', async () => {
    mode = 'ok';
    const client = new OcrClient(baseUrl, 'test-token');
    const result = await client.read(new Uint8Array([1, 2, 3]), 'application/pdf');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.fields.modelNumber?.text).toBe('WX-1000-AB');
    expect(lastAuth).toBe('Bearer test-token');
  });

  it('worker down gives NOT_SET_UP and typed entry stays available', async () => {
    const client = new OcrClient('http://127.0.0.1:1', 'test-token');
    const result = await client.read(new Uint8Array([1]), 'application/pdf');
    expect(result).toEqual({ ok: false, error: 'NOT_SET_UP' });
  });

  it('an invalid payload is UNREADABLE, never partially trusted', async () => {
    mode = 'bad';
    const client = new OcrClient(baseUrl, 'test-token');
    const result = await client.read(new Uint8Array([1]), 'application/pdf');
    expect(result).toEqual({ ok: false, error: 'UNREADABLE' });
    mode = 'ok';
  });
});
