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
  let mode: 'ok' | 'bad' | 'hang' = 'ok';

  beforeAll(async () => {
    server = createServer((req, res) => {
      if (mode === 'hang') return; // never answers: the client must time out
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

  it('returns a validated reading from the worker', async () => {
    mode = 'ok';
    const client = new OcrClient(baseUrl);
    const result = await client.readInvoice('/tmp/invoice.pdf');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.reading.fields.modelNumber?.text).toBe('WX-1000-AB');
  });

  it('worker down gives NOT_SET_UP and typed entry stays available', async () => {
    const client = new OcrClient('http://127.0.0.1:1');
    const result = await client.readInvoice('/tmp/invoice.pdf');
    expect(result).toEqual({ ok: false, reason: 'NOT_SET_UP' });
  });

  it('an invalid payload is UNREADABLE, never partially trusted', async () => {
    mode = 'bad';
    const client = new OcrClient(baseUrl);
    const result = await client.readInvoice('/tmp/invoice.pdf');
    expect(result).toEqual({ ok: false, reason: 'UNREADABLE' });
    mode = 'ok';
  });
});
