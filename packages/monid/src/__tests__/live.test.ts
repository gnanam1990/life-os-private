import { describe, expect, it } from 'vitest';
import type { HttpClient, HttpRequest } from '@lifeos/contracts';
import { MonidClient } from '../client.js';

// Real-path suite (test:live). Skips cleanly without MONID_API_KEY; never prints the key.

const KEY = process.env['MONID_API_KEY'] ?? null;
// Live runs happen only under `pnpm test:live` (LIVE=1), never in the default run.
const LIVE = process.env['LIVE'] === '1';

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

describe.skipIf(KEY === null || !LIVE)('monid live', () => {
  it('wallet balance is readable (free)', async () => {
    const client = new MonidClient(nodeHttpClient, 'https://api.monid.ai', async () => KEY);
    const balance = await client.walletBalance();
    expect(balance.ok).toBe(true);
  });

  it('one capped free discover call', async () => {
    const client = new MonidClient(nodeHttpClient, 'https://api.monid.ai', async () => KEY);
    const found = await client.discoverEndpoints('product search');
    expect(found.ok).toBe(true);
  });
});
