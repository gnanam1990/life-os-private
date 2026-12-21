import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { DraftWriter, OcrClient, Ports, SecretName } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { createLifeOs, type CoreRequest, type LifeOs } from '../core.js';

const VAULT = `vault_${'0'.repeat(25)}W`;
let counter = 0;

function makePorts(dataDir: string, extra: Partial<Ports> = {}): Ports {
  const keys = new Map<string, Uint8Array>();
  const secrets = new Map<string, string>();
  let tick = Date.parse('2026-12-19T00:00:00.000Z');
  return {
    clock: { now: () => new Date((tick += 7)), timezone: () => 'UTC' },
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
    secretStore: {
      has: async (n: SecretName) => secrets.has(n),
      get: async (n: SecretName) => secrets.get(n) ?? null,
      set: async (n: SecretName, v: string) => void secrets.set(n, v),
      delete: async (n: SecretName) => void secrets.delete(n),
    },
    httpClient: { request: async () => ({ ok: false as const, error: 'NETWORK' as const }) },
    ...extra,
  };
}

function call(core: LifeOs, method: string, path: string, body?: unknown, ctx: Partial<CoreRequest['context']> = {}) {
  counter += 1;
  return core.handle({
    method,
    path,
    ...(body !== undefined ? { body } : {}),
    query: {},
    context: { actorId: 'owner', vaultId: VAULT, requestId: `rid-${counter}`, ...ctx },
  });
}

const INR = (amountMinor: number) => ({ amountMinor, currency: 'INR' });
const dirs: string[] = [];
const cores: LifeOs[] = [];

async function freshCore(extra: Partial<Ports> = {}): Promise<LifeOs> {
  const dir = await mkdtemp(join(tmpdir(), 'lifeos-wiring-'));
  dirs.push(dir);
  const core = createLifeOs(makePorts(dir, extra));
  cores.push(core);
  return core;
}

afterEach(async () => {
  for (const c of cores.splice(0)) await c.dispose();
  for (const d of dirs.splice(0)) await rm(d, { recursive: true, force: true, maxRetries: 5 });
});

async function openCase(core: LifeOs, template = 'repair_or_replace'): Promise<string> {
  const res = await call(core, 'POST', '/v1/cases', { template, objective: 'Fridge LG GL-T292RPZY stopped cooling', currency: 'INR' });
  expect(res.success).toBe(true);
  return (res.data as { caseId: string }).caseId;
}

describe('case opened without a workspace', () => {
  it('lands in a named default workspace for its template, created once', async () => {
    const core = await freshCore();
    const a = await openCase(core);
    await openCase(core);
    const ws = await call(core, 'GET', '/v1/workspaces');
    const list = ws.data as { id: string; name: string; template: string }[];
    expect(list).toHaveLength(1);
    expect(list[0]?.name).toBe('Home assets and repair');
    // QA 0.1.0: the default workspace starts on the Local route, so text goes only to a model on
    // this device (the reader runs when one is set up; without one, unclear text gets choices).
    expect((list[0] as { modelRoute?: string }).modelRoute).toBe('local');
    const got = await call(core, 'GET', `/v1/cases/${a}`);
    expect((got.data as { workspaceName: string }).workspaceName).toBe('Home assets and repair');
  });
});

describe('owner-entered case inputs feed the comparison', () => {
  it('stores envelope, quote, trip and a manual offer, and preview computes from them', async () => {
    const core = await freshCore();
    const id = await openCase(core);
    expect((await call(core, 'PUT', `/v1/cases/${id}/envelope`, { amount: INR(5_000_000), tightMargin: INR(500_000) })).success).toBe(true);
    expect((await call(core, 'PUT', `/v1/cases/${id}/quote`, { amount: INR(1_200_000), includes: ['compressor'], validUntil: '2027-01-10' })).success).toBe(true);
    const trip = await call(core, 'POST', `/v1/cases/${id}/trip-components`, { name: 'Flights', amount: INR(2_000_000), locked: true, refundableUntil: '2027-01-05' });
    expect(trip.success).toBe(true);
    const offer = await call(core, 'POST', `/v1/cases/${id}/offers`, {
      title: 'LG GL-T292RPZY', seller: 'Local store', price: INR(2_600_000), delivery: INR(0), installation: INR(0), discount: INR(0),
      condition: 'new', url: 'https://example.org/listing',
    });
    expect(offer.success).toBe(true);
    expect((offer.data as { price: { label: string } }).price.label).toBe('owner_entered');

    const got = (await call(core, 'GET', `/v1/cases/${id}`)).data as { envelope: unknown; quote: unknown; tripComponents: unknown[]; offers: unknown[] };
    expect(got.envelope).not.toBeNull();
    expect(got.quote).not.toBeNull();
    expect(got.tripComponents).toHaveLength(1);
    expect(got.offers).toHaveLength(1);

    const preview = await call(core, 'POST', `/v1/cases/${id}/preview`);
    const rows = preview.data as { optionId: string; state: string; remaining: { amountMinor: number } | null }[];
    const repair = rows.find((r) => r.optionId === 'repair');
    expect(repair?.state).toBe('fits');
    expect(repair?.remaining?.amountMinor).toBe(5_000_000 - 2_000_000 - 1_200_000);
  });

  it('takes a manual quote with no link (a shop\'s spoken quote), and still refuses a link that is not http(s)', async () => {
    const core = await freshCore();
    const id = await openCase(core);
    const spoken = await call(core, 'POST', `/v1/cases/${id}/offers`, {
      title: 'Drum bearing replacement', seller: 'Corner repair shop', price: INR(650_000), condition: 'unknown',
    });
    expect(spoken.success).toBe(true);
    expect(spoken.data).toMatchObject({ url: null, sourceEndpoint: 'owner_entered' });
    const explicitNull = await call(core, 'POST', `/v1/cases/${id}/offers`, {
      title: 'Second quote', seller: 'Another shop', price: INR(700_000), condition: 'unknown', url: null,
    });
    expect(explicitNull.success).toBe(true);
    const bad = await call(core, 'POST', `/v1/cases/${id}/offers`, {
      title: 'Bad link', seller: 'Shop', price: INR(1), condition: 'new', url: 'ftp://nope',
    });
    expect(bad.error?.code).toBe('VALIDATION_FAILED');
    const got = (await call(core, 'GET', `/v1/cases/${id}`)).data as { offers: { url: string | null }[] };
    expect(got.offers.map((o) => o.url)).toEqual([null, null]);
  });

  it('refuses a figure in another currency and an update without a revision', async () => {
    const core = await freshCore();
    const id = await openCase(core);
    const usd = await call(core, 'PUT', `/v1/cases/${id}/envelope`, { amount: { amountMinor: 100, currency: 'USD' }, tightMargin: INR(0) });
    expect(usd.error?.code).toBe('CURRENCY_MISMATCH');
    await call(core, 'PUT', `/v1/cases/${id}/envelope`, { amount: INR(100), tightMargin: INR(0) });
    const again = await call(core, 'PUT', `/v1/cases/${id}/envelope`, { amount: INR(200), tightMargin: INR(0) });
    expect(again.error?.code).toBe('VALIDATION_FAILED');
    const withRev = await call(core, 'PUT', `/v1/cases/${id}/envelope`, { amount: INR(200), tightMargin: INR(0) }, { expectedRevision: 1 });
    expect(withRev.success).toBe(true);
  });
});

describe('decisions, watches, plans and vaults read models', () => {
  it('moves the case through waiting and done and lists the decision with its title', async () => {
    const core = await freshCore();
    const id = await openCase(core);
    const dec = await call(core, 'POST', `/v1/cases/${id}/decision`, { choice: 'repair', reason: 'cheaper', checkInDate: '2027-01-20', isException: false });
    expect(dec.success).toBe(true);
    expect(((await call(core, 'GET', `/v1/cases/${id}`)).data as { case: { state: string } }).case.state).toBe('waiting');
    const list = (await call(core, 'GET', '/v1/decisions')).data as { decisions: { id: string; title: string; revision: number }[] };
    expect(list.decisions[0]?.title).toContain('Fridge');
    const decision = list.decisions[0]!;
    const patched = await call(core, 'PATCH', `/v1/decisions/${decision.id}`, { isException: true }, { expectedRevision: decision.revision });
    expect(patched.success).toBe(true);
    const out = await call(core, 'POST', `/v1/cases/${id}/outcome`, { outcome: 'Owner-reported', outcomeDate: '2027-01-21' }, { expectedRevision: decision.revision + 1 });
    expect(out.success).toBe(true);
    expect(((await call(core, 'GET', `/v1/cases/${id}`)).data as { case: { state: string } }).case.state).toBe('done');

    // The case is closed with an outcome, so its check-in no longer shows in Plans.
    const plans = (await call(core, 'GET', '/v1/plans')).data as { days: { date: string; items: string[] }[] };
    expect(plans.days.some((d) => d.items.some((i) => i.startsWith('Check-in')))).toBe(false);
  });

  it('names a case by its short title in Plans and Decisions, never the whole message with its amounts (acceptance 0.1.0)', async () => {
    const core = await freshCore();
    const res = await call(core, 'POST', '/v1/cases', { template: 'repair_or_replace', objective: 'Our washing machine stopped draining. The repair shop quoted 6500 to replace the drain pump.', currency: 'INR' });
    const id = (res.data as { caseId: string }).caseId;
    await call(core, 'POST', `/v1/cases/${id}/decision`, { choice: 'repair', reason: 'cheaper', checkInDate: '2027-01-20', isException: false });
    const plans = (await call(core, 'GET', '/v1/plans')).data as { days: { date: string; items: string[] }[] };
    const items = plans.days.flatMap((d) => d.items);
    expect(items).toContain('Check-in: Our washing machine stopped draining');
    expect(items.join(' ')).not.toContain('6500');
    const list = (await call(core, 'GET', '/v1/decisions')).data as { decisions: { title: string }[] };
    expect(list.decisions[0]?.title).toBe('Our washing machine stopped draining');
  });

  it('lists watches with their observations and spend, and summarises the vault', async () => {
    const core = await freshCore();
    const id = await openCase(core);
    const watch = await call(core, 'POST', '/v1/watches', {
      caseId: id, subject: { modelNumber: 'GL-T292RPZY', market: 'IN', condition: 'new' }, target: INR(2_400_000),
      everyHours: 24, limits: { callsPerDay: 1, totalSpendUsd: 1, endDate: '2027-02-01' },
    });
    expect(watch.success).toBe(true);
    const watches = (await call(core, 'GET', '/v1/watches')).data as { watches: { observations: unknown[]; spentUsd: number }[] };
    expect(watches.watches).toHaveLength(1);
    expect(watches.watches[0]?.spentUsd).toBe(0);
    const vaults = (await call(core, 'GET', '/v1/vaults')).data as { vaults: { id: string; storedFields: string[]; workspaces: unknown[] }[] };
    expect(vaults.vaults[0]?.id).toBe(VAULT);
    expect(vaults.vaults[0]?.storedFields.some((f) => f.startsWith('cases'))).toBe(true);
    expect(vaults.vaults[0]?.workspaces).toHaveLength(1);
  });

  it('reads a query string carried in the path, as IPC and in-process hosts send it', async () => {
    const core = await freshCore();
    expect((await call(core, 'GET', '/v1/actions?state=awaiting_approval')).success).toBe(true);
    expect((await call(core, 'GET', '/v1/actions?state=nonsense')).error?.code).toBe('VALIDATION_FAILED');
  });

  it('computes a scorecard from stored episodes', async () => {
    const core = await freshCore();
    await openCase(core);
    const sc = (await call(core, 'GET', '/v1/scorecard')).data as { families: { measures: { key: string }[] }[] };
    expect(sc.families[0]?.measures.map((m) => m.key)).toContain('final_choice_changes');
  });
});

const REGION = { page: 1, x: 10, y: 20, w: 100, h: 12 };
const fakeOcr: OcrClient = {
  read: async () => ({
    ok: true,
    value: { fields: { modelNumber: { text: 'GL-T292RPZY', region: REGION, confidence: 0.98, perChar: [0.99] } } },
  }),
};

describe('invoice files and voice questions', () => {
  it('answers NOT_SET_UP when no reader is configured', async () => {
    const core = await freshCore();
    const res = await call(core, 'POST', '/v1/imports', { mime: 'image/png', contentBase64: 'iVBORw0KGgo=' });
    expect(res.error?.code).toBe('NOT_SET_UP');
  });

  it('reads a file through the OCR port, stores it, and answers a question citing its region', async () => {
    const core = await freshCore({ ocrClient: fakeOcr });
    const res = await call(core, 'POST', '/v1/imports', { mime: 'image/png', contentBase64: 'iVBORw0KGgo=' });
    expect(res.success).toBe(true);
    expect((res.data as { reading: { fields: { modelNumber: { text: string } } } }).reading.fields.modelNumber.text).toBe('GL-T292RPZY');
    const answer = await call(core, 'POST', '/v1/voice/questions', { transcript: 'What is the model number?' });
    expect(answer.success).toBe(true);
    expect((answer.data as { source: { region: unknown } }).source.region).toEqual(REGION);
    const none = await call(core, 'POST', '/v1/voice/questions', { transcript: 'When did I buy it?' });
    expect(none.error?.code).toBe('NOT_FOUND');
    const documentId = (res.data as { documentId: string }).documentId;
    const stored = await call(core, 'GET', `/v1/documents/${documentId}`);
    expect(stored.data).toMatchObject({ id: documentId, caseId: null, reading: { fields: { modelNumber: { text: 'GL-T292RPZY', region: REGION } } } });
    expect((await call(core, 'GET', `/v1/documents/doc_${'9'.repeat(26)}`)).error?.code).toBe('NOT_FOUND');
    expect((await call(core, 'GET', '/v1/documents/nope')).error?.code).toBe('NOT_FOUND');
  });
});

describe('GET /v1/cases/{id} names the workspace route', () => {
  it('so the Decide tab draft studio starts on it', async () => {
    const core = await freshCore();
    const caseId = await openCase(core);
    const data = (await call(core, 'GET', `/v1/cases/${caseId}`)).data as { workspaceRoute: string | null };
    expect(['local', 'states_only', 'text_with_preview', 'none']).toContain(data.workspaceRoute);
  });
});

describe('POST /v1/drafts', () => {
  const body = { purpose: 'reply', route: 'text_with_preview', previewedText: 'Please confirm the repair date.', previewHash: 'a'.repeat(64) };

  it('answers NOT_SET_UP without a drafting endpoint', async () => {
    const core = await freshCore();
    expect((await call(core, 'POST', '/v1/drafts', body)).error?.code).toBe('NOT_SET_UP');
  });

  it('returns the writer text and maps a route refusal', async () => {
    const writer: DraftWriter = {
      draft: async (input) => (input.route === 'local' ? { ok: false, error: 'ROUTE_DENIED' } : { ok: true, value: { text: 'Draft text' } }),
    };
    const core = await freshCore({ draftWriter: writer });
    expect((await call(core, 'POST', '/v1/drafts', body)).data).toEqual({ text: 'Draft text' });
    expect((await call(core, 'POST', '/v1/drafts', { ...body, route: 'local' })).error?.code).toBe('MODEL_ROUTE_NONE');
  });

  // Video round, PRD US-13: the lifeos-draft call left the device with no Receipt row; the board
  // call has written one since #66. Every draft call that reached an endpoint is now a row, under
  // the case the studio sent, ok or failed; a refusal before any call writes none.
  it('writes one Receipt row per draft call, under the case, ok or failed', async () => {
    const endpoints = { hosted: { baseUrl: 'https://api.example.test/v1', model: 'gpt-x' }, local: { baseUrl: 'http://127.0.0.1:11434', model: 'lifeos-draft' } };
    let answer: 'ok' | 'UNAVAILABLE' | 'NOT_SET_UP' = 'ok';
    const writer: DraftWriter = {
      draft: async () => (answer === 'ok' ? { ok: true, value: { text: 'Draft text' } } : { ok: false, error: answer }),
      endpoints: () => endpoints,
    };
    const core = await freshCore({ draftWriter: writer });
    const caseId = await openCase(core);
    expect((await call(core, 'POST', '/v1/drafts', { ...body, route: 'local', caseId })).data).toEqual({ text: 'Draft text' });
    answer = 'UNAVAILABLE';
    await call(core, 'POST', '/v1/drafts', { ...body, caseId });
    answer = 'NOT_SET_UP';
    await call(core, 'POST', '/v1/drafts', { ...body, caseId });
    const receipts = ((await call(core, 'GET', '/v1/receipts')).data as { caseId: string | null; purpose?: string; provider: string; endpoint: string; status: string; fieldsSent: string[] }[]).filter((r) => r.purpose === 'draft');
    expect(receipts).toHaveLength(2);
    const local = receipts.find((r) => r.provider === 'local_model');
    expect(local).toMatchObject({ caseId, endpoint: 'http://127.0.0.1:11434/v1/chat/completions', status: 'ok', fieldsSent: ['previewed_text'] });
    expect(receipts.find((r) => r.provider === 'hosted_model')).toMatchObject({ caseId, endpoint: 'https://api.example.test/v1/chat/completions', status: 'failed' });
  });

  it('GET /v1/drafts/endpoints names where drafts may go, and nothing without a writer', async () => {
    const endpoints = { local: { baseUrl: 'http://127.0.0.1:11434', model: 'lifeos-draft' } };
    const writer: DraftWriter = { draft: async () => ({ ok: false, error: 'NOT_SET_UP' }), endpoints: () => endpoints };
    expect((await call(await freshCore({ draftWriter: writer }), 'GET', '/v1/drafts/endpoints')).data).toEqual(endpoints);
    expect((await call(await freshCore(), 'GET', '/v1/drafts/endpoints')).data).toEqual({});
  });
});

describe('hosts without a revision header', () => {
  it('read the expected revision from the query string, and refuse a stale one', async () => {
    const core = await freshCore();
    const caseId = await openCase(core);
    const created = await call(core, 'PUT', `/v1/cases/${caseId}/envelope`, { amount: INR(1_000_000), tightMargin: INR(100_000) });
    expect(created.success).toBe(true);
    const updated = await call(core, 'PUT', `/v1/cases/${caseId}/envelope?expectedRevision=1`, { amount: INR(2_000_000), tightMargin: INR(100_000) });
    expect(updated.success).toBe(true);
    const stale = await call(core, 'PUT', `/v1/cases/${caseId}/envelope?expectedRevision=1`, { amount: INR(3_000_000), tightMargin: INR(100_000) });
    expect(stale.success).toBe(false);
  });
});

describe('engine input mapping', () => {
  it('is shared by the core preview and the page', async () => {
    const { engineInputFromRecords } = await import('../engine-input.js');
    const input = engineInputFromRecords({
      theCase: { id: 'case_A', currency: 'INR' },
      envelope: null,
      tripComponents: [],
      quotes: [],
      offers: [],
      nowIso: '2026-12-19T00:00:00Z',
    });
    // A missing budget is unknown, not zero: every host computes the same unknown remaining.
    expect(input.envelope).toBeNull();
    expect(input.tightMargin).toBeNull();
    expect(input.repairQuote).toBeNull();
    expect(input.replacement?.price.label).toBe('missing');
  });

  it('a stored budget passes through as the envelope and tight margin', async () => {
    const { engineInputFromRecords } = await import('../engine-input.js');
    const input = engineInputFromRecords({
      theCase: { id: 'case_A', currency: 'INR' },
      envelope: { amount: INR(5_000_000), tightMargin: INR(500_000) },
      tripComponents: [],
      quotes: [],
      offers: [],
      nowIso: '2026-12-19T00:00:00Z',
    });
    expect(input.envelope).toEqual(INR(5_000_000));
    expect(input.tightMargin).toEqual(INR(500_000));
  });
});

describe('the local owner approves', () => {
  it('resolves the default host actor to an owner profile', async () => {
    const core = await freshCore();
    const prepared = await call(core, 'POST', '/v1/actions/prepare', {
      caseId: `case_${'0'.repeat(25)}1`,
      level: 'external_commitment',
      kind: 'send_message',
      target: 'provider support',
      details: { amountMinor: 42000, merchant: 'Acme' },
      ttlSeconds: 3600,
    });
    expect(prepared.success).toBe(true);
    const id = (prepared.data as { action: { id: string } }).action.id;
    const res = await call(core, 'POST', `/v1/actions/${id}/approve`, { approverId: 'owner', expectedRevision: 1 });
    expect(res.success).toBe(true);
  });
});

// QA 0.1.0 (PRD US-13): the Receipt lists every outside call, but a board generation wrote no
// row: only the message reader, drafts and lookups did.
describe('board generation calls are on the Receipt', () => {
  it('writes one receipt row per model call the generator reports, ok or failed', async () => {
    const calls = [
      { endpoint: 'http://127.0.0.1:11434/v1/chat/completions', fieldsSent: ['model', 'messages.content'], notSent: ['amounts', 'names'], latencyMs: 4100, status: 'failed' as const },
      { endpoint: 'http://127.0.0.1:11434/v1/chat/completions', fieldsSent: ['model', 'messages.content'], notSent: ['amounts', 'names'], latencyMs: 3900, status: 'ok' as const },
    ];
    const core = await freshCore({
      screenGenerator: { generate: async () => ({ fallback: true as const, reason: 'invalid_twice' as const, calls }) },
    });
    await call(core, 'PATCH', '/v1/settings', { APP_MARKET: 'IN', APP_CURRENCY: 'INR' });
    const id = await openCase(core);
    const screened = await call(core, 'POST', `/v1/cases/${id}/screen`, { group: 'core' });
    expect(screened.error).toBeNull();
    expect(screened.data).toEqual({ fallback: true, reason: 'invalid_twice' });
    const receipts = (await call(core, 'GET', '/v1/receipts')).data as { caseId: string | null; purpose?: string; provider: string; status: string; latencyMs: number }[];
    const board = receipts.filter((r) => r.purpose === 'screen');
    expect(board.map((r) => r.status).sort()).toEqual(['failed', 'ok']);
    expect(board.every((r) => r.caseId === id && r.provider === 'local_model')).toBe(true);
  });
});
