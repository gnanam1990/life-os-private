// S4: model validity spike. Runs ~10 case descriptions x 20 runs against the
// model endpoint chosen in .env.local and prints valid-screen rate, retries and
// time. Run by the owner after HUMAN-5: `pnpm tsx tools/spikes/s4-model-validity.ts`.
// Never print prompts, replies or keys.

import { readFileSync } from 'node:fs';
import { CaseDescriptionSchema, type HttpRequest, type HttpResponse, type Result } from '@lifeos/contracts';
import { ModelClient } from '@lifeos/model';

function loadEnv(path: string): Record<string, string> {
  try {
    const out: Record<string, string> = {};
    for (const line of readFileSync(path, 'utf8').split('\n')) {
      const m = /^([A-Z0-9_]+)=(.+)$/.exec(line.trim());
      if (m?.[1] !== undefined && m[2] !== undefined) out[m[1]] = m[2];
    }
    return out;
  } catch {
    return {};
  }
}

const httpClient = {
  async request(req: HttpRequest): Promise<Result<HttpResponse, 'TIMEOUT' | 'NETWORK'>> {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), req.timeoutMs);
    try {
      const res = await fetch(req.url, { method: req.method, headers: req.headers, body: req.body, signal: ac.signal });
      return { ok: true, value: { status: res.status, headers: {}, body: await res.text() } };
    } catch {
      return { ok: false, error: 'NETWORK' };
    } finally {
      clearTimeout(timer);
    }
  },
};

const KINDS = ['washer', 'laptop', 'phone', 'bike', 'tv', 'fridge', 'camera', 'sofa', 'printer', 'watch'] as const;

function caseFor(kind: string, i: number) {
  return CaseDescriptionSchema.parse({
    case: { id: `case_${String(i + 1).padStart(2, '1').repeat(13).slice(0, 26).replace(/0/g, '1')}`, type: 'repair_or_replace', market: 'IN', asset: { kind, brand: 'brandx', model: `m${i}` } },
    options: [
      { id: 'repair', state: 'fits' },
      { id: 'replace', state: 'shortfall' },
    ],
    offers: [{ id: `offer_${'3'.repeat(26)}`, source: 'monid', match: 'exact', label: 'observed' }],
    shops: [{ id: `shop_${'4'.repeat(26)}`, rating_band: 'high' }],
    evidence: [{ id: `ev_${'5'.repeat(26)}`, kind: 'invoice', text: `invoice for the ${kind}`, untrusted: false }],
    missing: [],
    locked: [],
    mirror: { status: 'ready' },
    advisor: { stance: 'repair' },
    challenger: { stance: 'wait' },
  });
}

async function main(): Promise<void> {
  const env = loadEnv('.env.local');
  const baseUrl = env['OPENAI_BASE_URL'];
  const model = env['OPENAI_MODEL'];
  const key = env['OPENAI_API_KEY'];
  if (baseUrl === undefined || model === undefined || key === undefined) {
    console.log('not set up: put OPENAI_BASE_URL, OPENAI_MODEL and OPENAI_API_KEY in .env.local (owner step HUMAN-5)');
    return;
  }
  const client = new ModelClient({
    httpClient,
    baseUrl,
    model,
    secretStore: { has: async () => true, get: async () => key, set: async () => {}, delete: async () => {} },
    onLog: () => {},
  });
  const runsPerCase = 20;
  let valid = 0;
  let totalMs = 0;
  let runs = 0;
  for (const [i, kind] of KINDS.entries()) {
    const cd = caseFor(kind, i + 1);
    for (let r = 0; r < runsPerCase; r += 1) {
      const started = Date.now();
      const result = await client.generateScreen({ caseDescription: cd, group: 'repair_or_replace', route: 'states_only' });
      runs += 1;
      totalMs += Date.now() - started;
      if (!result.fallback) valid += 1;
    }
  }
  console.log(`model: ${model}`);
  console.log(`valid screens: ${valid}/${runs}`);
  console.log(`mean ms per run: ${Math.round(totalMs / runs)}`);
  console.log(`pass mark (9 of 10 complete within ~10s): ${valid / runs >= 0.9 && totalMs / runs <= 10_000 ? 'met' : 'not met'}`);
}

await main();
