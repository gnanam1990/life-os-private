import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { Ports } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { createLifeOs, type LifeOs } from '@lifeos/app-core';
import { createScreenGenerator, type LogLine } from '@lifeos/model';
import { liveModels } from './live-models.js';

// Generated boards against the owner's real local model (Ollama), through the same case
// pipeline the thread reply and the screen route use. Runs only with LIVE=1 and
// SCREEN_MODEL_BASE_URL set, for example
//   LIVE=1 SCREEN_MODEL_BASE_URL=http://127.0.0.1:11434 OPENAI_REASONING_EFFORT=none
// (SCREEN_MODEL names another model; the default is lifeos-screen, the model the app uses)
// Each case is a different kind with different owner inputs; the report (outcome, reason,
// retries, ms and the validator's errors per attempt) is written to SCREEN_REPORT when set.

const LIVE = process.env['LIVE'] === '1';
const BASE = process.env['SCREEN_MODEL_BASE_URL'];
const MODEL = liveModels(process.env).screen;
const EFFORT = process.env['OPENAI_REASONING_EFFORT'] === 'none' ? ({ reasoningEffort: 'none' } as const) : {};
const REPORT = process.env['SCREEN_REPORT'];
const VAULT = `vault_${'0'.repeat(25)}S`;
const CURRENCY = 'EUR';
const money = (euros: number) => ({ amountMinor: euros * 100, currency: CURRENCY });

type Setup = (core: LifeOs, caseId: string, ctx: () => Ctx) => Promise<void>;
interface Ctx {
  actorId: string;
  vaultId: string;
  requestId: string;
}

async function must(core: LifeOs, req: Parameters<LifeOs['handle']>[0]): Promise<unknown> {
  const res = await core.handle(req);
  if (!res.success) throw new Error(`${req.method} ${req.path}: ${JSON.stringify(res.error)}`);
  return res.data;
}

const offer = (title: string, seller: string, euros: number, condition: 'new' | 'used' | 'refurbished' = 'new') => ({
  title,
  seller,
  price: money(euros),
  condition,
  url: `https://shop.example/${seller.toLowerCase().replace(/\W+/g, '-')}`,
});

const addOffers = (...offers: ReturnType<typeof offer>[]): Setup => async (core, caseId, ctx) => {
  for (const o of offers) await must(core, { method: 'POST', path: `/v1/cases/${caseId}/offers`, body: o, context: ctx() });
};
const addQuote = (euros: number): Setup => async (core, caseId, ctx) => {
  await must(core, { method: 'PUT', path: `/v1/cases/${caseId}/quote`, body: { amount: money(euros), includes: ['parts', 'labour'], validUntil: '2027-01-15' }, context: ctx() });
};
const addEnvelope = (euros: number): Setup => async (core, caseId, ctx) => {
  await must(core, { method: 'PUT', path: `/v1/cases/${caseId}/envelope`, body: { amount: money(euros), tightMargin: money(50) }, context: ctx() });
};
const addTrip = (name: string, euros: number, locked: boolean): Setup => async (core, caseId, ctx) => {
  await must(core, { method: 'POST', path: `/v1/cases/${caseId}/trip-components`, body: { name, amount: money(euros), locked, refundableUntil: locked ? null : '2027-01-10' }, context: ctx() });
};
const markMissing = (...items: string[]): Setup => async (core, caseId, ctx) => {
  const got = (await must(core, { method: 'GET', path: `/v1/cases/${caseId}`, context: ctx() })) as { case: { revision: number } };
  await must(core, { method: 'PATCH', path: `/v1/cases/${caseId}`, body: { missing: items }, context: { ...ctx(), expectedRevision: got.case.revision } });
};

interface LiveCase {
  name: string;
  template: string;
  objective: string;
  setup: Setup[];
}

const CASES: LiveCase[] = [
  { name: 'repair, nothing entered', template: 'repair_or_replace', objective: 'Dishwasher stopped draining', setup: [] },
  { name: 'repair with a quote', template: 'repair_or_replace', objective: 'Washing machine drum is noisy', setup: [addQuote(180)] },
  { name: 'repair, quote and two offers', template: 'repair_or_replace', objective: 'Fridge compressor failing', setup: [addQuote(320), addOffers(offer('Fridge A', 'Store One', 650), offer('Fridge B', 'Store Two', 720))] },
  { name: 'repair, quote, offers and budget', template: 'repair_or_replace', objective: 'Oven heating element broken', setup: [addQuote(140), addOffers(offer('Oven C', 'Store One', 480)), addEnvelope(600)] },
  { name: 'repair, missing items', template: 'repair_or_replace', objective: 'Boiler pressure keeps dropping', setup: [addQuote(260), markMissing('Engineer report', 'Warranty card')] },
  { name: 'buy, nothing entered', template: 'buy_or_wait', objective: 'Buy a new laptop for work', setup: [] },
  { name: 'buy with two offers', template: 'buy_or_wait', objective: 'Get a new phone', setup: [addOffers(offer('Phone X', 'Store One', 799), offer('Phone X used', 'Store Three', 520, 'used'))] },
  { name: 'buy, offers and budget', template: 'buy_or_wait', objective: 'Buy a standing desk', setup: [addOffers(offer('Desk 1', 'Store One', 420), offer('Desk 2', 'Store Two', 390, 'refurbished'), offer('Desk 3', 'Store Four', 510)), addEnvelope(450)] },
  { name: 'renewal', template: 'renew_or_cancel', objective: 'Broadband plan renews next month', setup: [] },
  { name: 'money back', template: 'recover_money', objective: 'Refund for a cancelled flight', setup: [] },
  { name: 'trip with components', template: 'book_or_hold', objective: 'Book the train and hotel for the conference', setup: [addTrip('Train', 120, true), addTrip('Hotel', 300, false)] },
  { name: 'repair, budget only', template: 'repair_or_replace', objective: 'Car battery keeps dying', setup: [addEnvelope(400)] },
];

interface Attempt {
  content: string;
  status: number | null;
  ms: number;
}

describe.skipIf(!LIVE || BASE === undefined)('Generated boards, live local model', () => {
  it(`generates a board for ${CASES.length} kinds of case`, async () => {
    const keys = new Map<string, Uint8Array>();
    const attempts: Attempt[] = [];
    const logs: LogLine[] = [];
    const httpClient: Ports['httpClient'] = {
      async request(r) {
        const started = Date.now();
        try {
          const res = await fetch(r.url, { method: r.method, headers: r.headers, ...(r.body !== undefined ? { body: r.body } : {}), signal: AbortSignal.timeout(r.timeoutMs) });
          const body = await res.text();
          let content = '';
          try {
            content = (JSON.parse(body) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content ?? '';
          } catch {
            content = body.slice(0, 300);
          }
          attempts.push({ content, status: res.status, ms: Date.now() - started });
          return { ok: true as const, value: { status: res.status, headers: {}, body } };
        } catch {
          attempts.push({ content: '', status: null, ms: Date.now() - started });
          return { ok: false as const, error: 'NETWORK' as const };
        }
      },
    };
    // Ollama ignores the bearer token; the client still needs one set, as on Connections.
    const secretStore: Ports['secretStore'] = { has: async () => true, get: async () => 'ollama-local', set: async () => {}, delete: async () => {} };
    const ports: Ports = {
      clock: { now: () => new Date(), timezone: () => 'UTC' },
      dbFactory: new NodeDbFactory(join(tmpdir(), `lifeos-live-screen-${Date.now()}`)),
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
      screenGenerator: createScreenGenerator({
        httpClient, secretStore, baseUrl: BASE as string, model: MODEL, ...EFFORT,
        onLog: (line) => logs.push(line),
      }),
    };
    const core = createLifeOs(ports);
    let n = 0;
    const ctx = (): Ctx => ({ actorId: 'owner', vaultId: VAULT, requestId: `live-${(n += 1)}` });
    await must(core, { method: 'PATCH', path: '/v1/settings', body: { APP_MARKET: 'DE', APP_CURRENCY: CURRENCY }, context: ctx() });

    const rows = [];
    for (const c of CASES) {
      const created = (await must(core, { method: 'POST', path: '/v1/cases', body: { template: c.template, objective: c.objective, currency: CURRENCY }, context: ctx() })) as { caseId: string };
      for (const step of c.setup) await step(core, created.caseId, ctx);
      const before = attempts.length;
      const logsBefore = logs.length;
      const started = Date.now();
      const res = await core.handle({ method: 'POST', path: `/v1/cases/${created.caseId}/screen`, context: ctx() });
      const data = (res.success ? res.data : null) as { fallback?: boolean; reason?: string; program?: string; errors?: string[] } | null;
      rows.push({
        name: c.name,
        template: c.template,
        generated: data?.fallback === false,
        reason: res.success ? (data?.reason ?? null) : res.error.code,
        ms: Date.now() - started,
        errors: logs.slice(logsBefore).map((l) => l.errors ?? null),
        calls: attempts.slice(before).map((a) => ({ status: a.status, ms: a.ms, content: a.content })),
      });
    }
    await core.dispose();
    const generated = rows.filter((r) => r.generated).length;
    const report = { model: MODEL, at: new Date().toISOString(), generated, total: rows.length, rows };
    if (REPORT !== undefined) {
      mkdirSync(join(REPORT, '..'), { recursive: true });
      writeFileSync(REPORT, JSON.stringify(report, null, 2));
    }
    process.stdout.write(`generated boards: ${generated}/${rows.length}\n`);
    for (const r of rows) process.stdout.write(`  ${r.generated ? 'ok  ' : 'FAIL'} ${r.name} (${r.reason ?? 'program'}, ${r.ms} ms, ${r.calls.length} calls)\n`);
    expect(generated / rows.length).toBeGreaterThanOrEqual(Number(process.env['SCREEN_MIN_RATE'] ?? '0'));
  }, 900_000);
});
