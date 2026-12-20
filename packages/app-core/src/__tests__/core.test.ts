import { describe, expect, it } from 'vitest';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { Ports, SecretName } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { createLifeOs, type CoreRequest } from '../core.js';

const VAULT = `vault_${'0'.repeat(25)}A`;
const WS = `ws_${'0'.repeat(25)}1`;

function makePorts(
  dataDir: string,
  shared?: { keys: Map<string, Uint8Array>; secrets: Map<string, string> },
): Ports & { keys: Map<string, Uint8Array>; secrets: Map<string, string> } {
  const keys = shared?.keys ?? new Map<string, Uint8Array>();
  const secrets = shared?.secrets ?? new Map<string, string>();
  return {
    keys,
    secrets,
    clock: { now: () => new Date('2026-12-19T00:00:00.000Z'), timezone: () => 'UTC' },
    dbFactory: new NodeDbFactory(dataDir),
    keyProvider: {
      async getVaultKey(vaultId: string) {
        const existing = keys.get(vaultId);
        if (existing) return { ok: true as const, value: existing };
        return { ok: false as const, error: 'NOT_FOUND' as const };
      },
      async createVaultKey(vaultId: string) {
        const key = crypto.getRandomValues(new Uint8Array(32));
        keys.set(vaultId, key);
        return key;
      },
      async deleteVaultKey(vaultId: string) {
        keys.delete(vaultId);
      },
    },
    secretStore: {
      async has(name: SecretName) {
        return secrets.has(name);
      },
      async get(name: SecretName) {
        return secrets.get(name) ?? null;
      },
      async set(name: SecretName, value: string) {
        secrets.set(name, value);
      },
      async delete(name: SecretName) {
        secrets.delete(name);
      },
    },
    httpClient: {
      async request() {
        return { ok: false as const, error: 'NETWORK' as const };
      },
    },
  };
}

function req(parts: Omit<CoreRequest, 'context'> & { context?: Partial<CoreRequest['context']> }): CoreRequest {
  return {
    ...parts,
    context: {
      actorId: 'prof_actor',
      vaultId: VAULT,
      workspaceId: WS,
      requestId: `req-${Math.random().toString(36).slice(2)}`,
      ...parts.context,
    },
  };
}

async function newCore() {
  const dir = join(tmpdir(), `lifeos-core-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const ports = makePorts(dir);
  await ports.keyProvider.createVaultKey(VAULT);
  const core = createLifeOs(ports);
  return { dir, ports, core };
}

async function createCase(core: ReturnType<typeof createLifeOs>): Promise<string> {
  const res = await core.handle(
    req({
      method: 'POST',
      path: '/v1/cases',
      body: { template: 'repair_or_replace', objective: 'Fix or replace the washer', currency: 'USD' },
    }),
  );
  expect(res.success).toBe(true);
  return (res.data as { caseId: string }).caseId;
}

describe('case lifecycle', () => {
  it('creates, reads, lists and patches a case; stale revision conflicts; repeat request id replays', async () => {
    const { core, dir } = await newCore();
    const caseId = await createCase(core);

    const got = await core.handle(req({ method: 'GET', path: `/v1/cases/${caseId}` }));
    expect(got.success).toBe(true);
    expect((got.data as { case: { template: string } }).case.template).toBe('repair_or_replace');

    const list = await core.handle(req({ method: 'GET', path: '/v1/cases' }));
    expect((list.data as { cases: unknown[]; countsByState: Record<string, number> }).cases.length).toBe(1);
    expect((list.data as { countsByState: Record<string, number> }).countsByState['open']).toBe(1);

    const patched = await core.handle(
      req({
        method: 'PATCH',
        path: `/v1/cases/${caseId}`,
        body: { state: 'waiting' },
        context: { expectedRevision: 1, requestId: 'req-patch-1' },
      }),
    );
    if (!patched.success) throw new Error('patch failed: ' + JSON.stringify(patched.error));
    expect((patched.data as { revision: number }).revision).toBe(2);

    const replay = await core.handle(
      req({
        method: 'PATCH',
        path: `/v1/cases/${caseId}`,
        body: { state: 'done' },
        context: { expectedRevision: 1, requestId: 'req-patch-1' },
      }),
    );
    expect(replay.success).toBe(true);
    expect((replay.data as { revision: number }).revision).toBe(2);
    const after = await core.handle(req({ method: 'GET', path: `/v1/cases/${caseId}` }));
    expect((after.data as { case: { state: string } }).case.state).toBe('waiting');

    const stale = await core.handle(
      req({
        method: 'PATCH',
        path: `/v1/cases/${caseId}`,
        body: { state: 'done' },
        context: { expectedRevision: 1 },
      }),
    );
    expect(stale.success).toBe(false);
    expect(stale.error?.code).toBe('CONFLICT_STALE_REVISION');

    const bad = await core.handle(req({ method: 'POST', path: '/v1/cases', body: { template: 5 } }));
    expect(bad.success).toBe(false);
    expect(bad.error?.code).toBe('VALIDATION_FAILED');

    const missing = await core.handle(req({ method: 'GET', path: `/v1/cases/case_${'0'.repeat(26)}` }));
    expect(missing.success).toBe(false);
    expect(missing.error?.code).toBe('NOT_FOUND');
    await core.dispose();
    await rm(dir, { recursive: true, force: true });
  });
});

describe('preview and decision have no outside effect', () => {
  it('neither preview nor decision touches the broker or an outside writer', async () => {
    const { core, dir, ports } = await newCore();
    let brokerCalls = 0;
    ports.lookupBroker = {
      async run() {
        brokerCalls += 1;
        return {
          status: 'ok',
          items: [],
          observedAt: '2026-12-19T00:00:00.000Z',
          fromCache: false,
        };
      },
    };
    const caseId = await createCase(core);
    const previewRes = await core.handle(
      req({ method: 'POST', path: `/v1/cases/${caseId}/preview`, body: { scenarios: [] } }),
    );
    expect(previewRes.success).toBe(true);
    const decisionRes = await core.handle(
      req({
        method: 'POST',
        path: `/v1/cases/${caseId}/decision`,
        body: { choice: 'repair', reason: 'cheaper', checkInDate: '2027-01-19', isException: false },
      }),
    );
    expect(decisionRes.success).toBe(true);
    expect(brokerCalls).toBe(0);

    const outcomeRes = await core.handle(
      req({
        method: 'POST',
        path: `/v1/cases/${caseId}/outcome`,
        body: { outcome: 'fixed', outcomeDate: '2027-01-19' },
        context: { expectedRevision: 1 },
      }),
    );
    expect(outcomeRes.success).toBe(true);
    expect(brokerCalls).toBe(0);
    await core.dispose();
    await rm(dir, { recursive: true, force: true });
  });
});

describe('restart restores state (T20)', () => {
  it('a case survives dispose and recreate on the same data folder', async () => {
    const first = await newCore();
    const caseId = await createCase(first.core);
    await first.core.dispose();

    const ports2 = makePorts(first.dir, { keys: first.ports.keys, secrets: first.ports.secrets });
    const core2 = createLifeOs(ports2);
    const got = await core2.handle(req({ method: 'GET', path: `/v1/cases/${caseId}` }));
    expect(got.success).toBe(true);
    expect((got.data as { case: { id: string } }).case.id).toBe(caseId);
    await core2.dispose();
    await rm(first.dir, { recursive: true, force: true });
  });
});

describe('connections', () => {
  it('PUT and DELETE pass the key to the SecretStore and keep nothing', async () => {
    const { core, dir, ports } = await newCore();
    const marker = 'monid_live_PLANTEDMARKER123';
    const put = await core.handle(
      req({ method: 'PUT', path: '/v1/connections/MONID_API_KEY', body: { key: marker } }),
    );
    expect(put.success).toBe(true);
    expect(await ports.secretStore.has('MONID_API_KEY')).toBe(true);

    const list = await core.handle(req({ method: 'GET', path: '/v1/connections' }));
    expect((list.data as { MONID_API_KEY: boolean }).MONID_API_KEY).toBe(true);
    expect(JSON.stringify(list)).not.toContain(marker);

    const fs = await import('node:fs/promises');
    const vaultDir = join(dir, 'vaults');
    const files = await fs.readdir(vaultDir).catch(() => [] as string[]);
    for (const file of files) {
      const raw = await fs.readFile(join(vaultDir, file));
      expect(raw.includes(marker)).toBe(false);
    }

    const del = await core.handle(req({ method: 'DELETE', path: '/v1/connections/MONID_API_KEY' }));
    expect(del.success).toBe(true);
    expect(await ports.secretStore.has('MONID_API_KEY')).toBe(false);

    const badService = await core.handle(req({ method: 'PUT', path: '/v1/connections/NOPE', body: { key: 'x' } }));
    expect(badService.success).toBe(false);
    await core.dispose();
    await rm(dir, { recursive: true, force: true });
  });
});

describe('screen and imports without ports', () => {
  it('screen falls back when no generator; imports report NOT_SET_UP without an OCR client', async () => {
    const { core, dir } = await newCore();
    const caseId = await createCase(core);
    const screenRes = await core.handle(
      req({ method: 'POST', path: `/v1/cases/${caseId}/screen`, body: { group: 'decide' } }),
    );
    expect(screenRes.success).toBe(true);
    expect((screenRes.data as { fallback: boolean }).fallback).toBe(true);

    const importRes = await core.handle(req({ method: 'POST', path: '/v1/imports', body: { mime: 'text/plain' } }));
    expect(importRes.success).toBe(false);
    expect(importRes.error?.code).toBe('NOT_SET_UP');
    await core.dispose();
    await rm(dir, { recursive: true, force: true });
  });
});

describe('lookups', () => {

  it('owner-entered delivery completes a buy comparison in the preview', async () => {
    const { core, dir, ports } = await newCore();
    ports.lookupBroker = {
      async run() {
        return {
          status: 'ok',
          items: [
            { title: 'washer X200', url: 'https://shop.example/x200', price: 640.0, seller: 'shop' },
          ],
          observedAt: '2026-12-19T00:00:00.000Z',
          fromCache: false,
        };
      },
    };
    const caseId = await createCase(core);
    const lookup = await core.handle(
      req({ method: 'POST', path: `/v1/cases/${caseId}/lookups/price`, body: { requestId: 'r1' } }),
    );
    expect(lookup.success).toBe(true);
    const detail = await core.handle(req({ method: 'GET', path: `/v1/cases/${caseId}` }));
    const offers = (detail.data as { offers: { id: string; revision: number }[] }).offers;
    expect(offers).toHaveLength(1);
    const offer = offers[0]!;
    const patched = await core.handle(
      req({
        method: 'PATCH',
        path: `/v1/cases/${caseId}/offers/${offer.id}`,
        body: { delivery: { amountMinor: 6000, currency: 'USD' } },
        context: { expectedRevision: offer.revision },
      }),
    );
    if (!patched.success) throw new Error('patch failed: ' + JSON.stringify(patched.error));
    const after = await core.handle(req({ method: 'GET', path: `/v1/cases/${caseId}` }));
    const afterOffers = (after.data as { offers: { delivery: { label: string } }[] }).offers;
    expect(afterOffers[0]!.delivery.label).toBe('owner_entered');
    const previewOf = async () => {
      const preview = await core.handle(req({ method: 'POST', path: `/v1/cases/${caseId}/preview`, body: { scenarios: [] } }));
      expect(preview.success).toBe(true);
      return (preview.data as { optionId: string; state: string; remaining: unknown }[]).find((s) => s.optionId === 'replace');
    };
    // No budget stored: what the replacement leaves is unknown, never a shortfall.
    expect(await previewOf()).toMatchObject({ state: 'incomplete', remaining: null });
    const usd = (amountMinor: number) => ({ amountMinor, currency: 'USD' });
    const budget = await core.handle(req({ method: 'PUT', path: `/v1/cases/${caseId}/envelope`, body: { amount: usd(300000), tightMargin: usd(0) } }));
    expect(budget.success).toBe(true);
    // With the budget, the owner-entered delivery completes the delivered cost: 300000 - (64000 + 6000).
    expect(await previewOf()).toMatchObject({ state: 'fits', remaining: usd(230000) });
    await core.dispose();
    await rm(dir, { recursive: true, force: true });
  });

  it('price lookup without a broker is NOT_SET_UP', async () => {
    const { core, dir } = await newCore();
    const caseId = await createCase(core);
    const res = await core.handle(
      req({ method: 'POST', path: `/v1/cases/${caseId}/lookups/price`, body: { requestId: 'r1' } }),
    );
    expect(res.success).toBe(false);
    expect(res.error?.code).toBe('NOT_SET_UP');
    await core.dispose();
    await rm(dir, { recursive: true, force: true });
  });
});

describe('statement import and ledger allocations', () => {
  it('importing a CSV statement opens renewal cases for recurring charges', async () => {
    const { core } = await newCore();
    const csv = [
      'Date,Description,Amount',
      '2026-10-01,NETFLIX.COM | STREAMING,-15.49',
      '2026-11-01,NETFLIX.COM | STREAMING,-15.49',
      '2026-11-02,CORNER SHOP,4.10',
    ].join('\n');
    const res = await core.handle(
      req({
        method: 'POST',
        path: '/v1/imports',
        body: {
          mime: 'text/csv',
          csvText: csv,
          mapping: { date: 'Date', description: 'Description', amount: 'Amount' },
          separator: '.',
        },
      }),
    );
    expect(res.success).toBe(true);
    const data = res.data as { rows: number; renewalCasesOpened: string[] };
    expect(data.rows).toBe(3);
    expect(data.renewalCasesOpened).toHaveLength(1);
    const cases = await core.handle(req({ method: 'GET', path: '/v1/cases' }));
    expect(cases.success).toBe(true);
  });

  it('twin charges in one statement both land, and re-importing replays with no new entries', async () => {
    const { core } = await newCore();
    const csv = [
      'Date,Description,Amount',
      '2026-11-02,CORNER SHOP,-4.10',
      '2026-11-02,CORNER SHOP,-4.10',
      '2026-11-03,REFUND,10.00',
    ].join('\n');
    const body = {
      mime: 'text/csv',
      csvText: csv,
      mapping: { date: 'Date', description: 'Description', amount: 'Amount' },
      separator: '.',
    };
    const first = await core.handle(req({ method: 'POST', path: '/v1/imports', body }));
    expect(first.success).toBe(true);
    expect((first.data as { ledgerEntriesWritten: number }).ledgerEntriesWritten).toBe(3);
    const entries = await core.handle(req({ method: 'GET', path: '/v1/ledger' }));
    expect(entries.success).toBe(true);
    const rows = entries.data as { id: string }[];
    expect(rows).toHaveLength(3);
    expect(new Set(rows.map((r) => r.id)).size).toBe(3);
    const second = await core.handle(req({ method: 'POST', path: '/v1/imports', body }));
    expect(second.success).toBe(true);
    expect((second.data as { ledgerEntriesWritten: number }).ledgerEntriesWritten).toBe(0);
  });

  it('a second allocation in a different currency is rejected', async () => {
    const { core } = await newCore();
    const csv = [
      'Date,Description,Amount,Currency',
      '2026-11-02,REFUND A,50.00,USD',
      '2026-11-03,REFUND B,50.00,EUR',
    ].join('\n');
    const importRes = await core.handle(
      req({
        method: 'POST',
        path: '/v1/imports',
        body: {
          mime: 'text/csv',
          csvText: csv,
          mapping: { date: 'Date', description: 'Description', amount: 'Amount', currency: 'Currency' },
          separator: '.',
        },
      }),
    );
    expect(importRes.success).toBe(true);
    const entries = await core.handle(req({ method: 'GET', path: '/v1/ledger' }));
    const rows = entries.data as { id: string; amount: { currency: string } }[];
    const usdCredit = rows.find((r) => r.amount.currency === 'USD');
    const eurCredit = rows.find((r) => r.amount.currency === 'EUR');
    expect(usdCredit).toBeDefined();
    expect(eurCredit).toBeDefined();
    const firstAlloc = await core.handle(
      req({
        method: 'POST',
        path: '/v1/ledger/allocations',
        body: { ledgerEntryId: usdCredit?.id, obligationId: 'ob_mix', amount: { amountMinor: 5000, currency: 'USD' } },
      }),
    );
    expect(firstAlloc.success).toBe(true);
    const mixedAlloc = await core.handle(
      req({
        method: 'POST',
        path: '/v1/ledger/allocations',
        body: { ledgerEntryId: eurCredit?.id, obligationId: 'ob_mix', amount: { amountMinor: 5000, currency: 'EUR' } },
      }),
    );
    expect(mixedAlloc.success).toBe(false);
    expect(mixedAlloc.error?.code).toBe('VALIDATION_FAILED');
  });

  it('allocating against an unknown ledger entry fails with NOT_FOUND', async () => {
    const { core } = await newCore();
    const res = await core.handle(
      req({
        method: 'POST',
        path: '/v1/ledger/allocations',
        body: { ledgerEntryId: 'entry_missing', obligationId: 'ob_x', amount: { amountMinor: 100, currency: 'USD' } },
      }),
    );
    expect(res.success).toBe(false);
    expect(res.error?.code).toBe('NOT_FOUND');
  });

  it('allocation requests are validated at the boundary', async () => {
    const { core } = await newCore();
    const res = await core.handle(
      req({ method: 'POST', path: '/v1/ledger/allocations', body: { ledgerEntryId: 'x' } }),
    );
    expect(res.success).toBe(false);
    expect(res.error?.code).toBe('VALIDATION_FAILED');
  });
});

describe('Mirror over the owner\'s past decisions (QA 0.1.0)', () => {
  const usd = (amountMinor: number) => ({ amountMinor, currency: 'USD' });
  type Core = ReturnType<typeof createLifeOs>;
  async function pastCase(core: Core, choice: string, outcome: string | null): Promise<string> {
    const caseId = await createCase(core);
    expect((await core.handle(req({ method: 'PUT', path: `/v1/cases/${caseId}/envelope`, body: { amount: usd(400000), tightMargin: usd(0) } }))).success).toBe(true);
    expect((await core.handle(req({ method: 'PUT', path: `/v1/cases/${caseId}/quote`, body: { amount: usd(65000), includes: ['drain pump'], validUntil: '2027-03-01' } }))).success).toBe(true);
    expect((await core.handle(req({ method: 'POST', path: `/v1/cases/${caseId}/decision`, body: { choice, reason: 'made-up reason', checkInDate: '2027-01-19', isException: false } }))).success).toBe(true);
    if (outcome !== null) {
      const res = await core.handle(req({ method: 'POST', path: `/v1/cases/${caseId}/outcome`, body: { outcome, outcomeDate: '2027-01-19' }, context: { expectedRevision: 1 } }));
      expect(res.success).toBe(true);
    }
    return caseId;
  }
  async function mirrorOf(core: Core, caseId: string) {
    const res = await core.handle(req({ method: 'GET', path: `/v1/cases/${caseId}` }));
    const opinions = (res.data as { opinions: { kind: string; stance: string; abstained: boolean; comparableCount: number }[] }).opinions;
    return opinions.find((o) => o.kind === 'mirror');
  }

  it('abstains with too few confirmed decisions, then uses the real ones and says how many', async () => {
    const { core, dir } = await newCore();
    await pastCase(core, 'repair', 'Verified');
    await pastCase(core, 'repair', null);
    const open = await createCase(core);
    await core.handle(req({ method: 'PUT', path: `/v1/cases/${open}/envelope`, body: { amount: usd(400000), tightMargin: usd(0) } }));
    await core.handle(req({ method: 'PUT', path: `/v1/cases/${open}/quote`, body: { amount: usd(70000), includes: [], validUntil: '2027-03-01' } }));
    expect(await mirrorOf(core, open)).toMatchObject({ abstained: true, stance: 'abstain', comparableCount: 1 });

    await pastCase(core, 'repair', 'Owner-reported: fixed');
    await pastCase(core, 'replace', 'Verified');
    expect(await mirrorOf(core, open)).toMatchObject({ abstained: false, stance: 'repair', comparableCount: 3 });
    await core.dispose();
    await rm(dir, { recursive: true, force: true });
  });

  it('honours the owner\'s MIRROR_MIN_COMPARABLE setting', async () => {
    const { core, dir } = await newCore();
    await pastCase(core, 'wait', 'Verified');
    const open = await createCase(core);
    await core.handle(req({ method: 'PUT', path: `/v1/cases/${open}/envelope`, body: { amount: usd(400000), tightMargin: usd(0) } }));
    await core.handle(req({ method: 'PUT', path: `/v1/cases/${open}/quote`, body: { amount: usd(70000), includes: [], validUntil: '2027-03-01' } }));
    expect(await mirrorOf(core, open)).toMatchObject({ abstained: true });
    expect((await core.handle(req({ method: 'PATCH', path: '/v1/settings', body: { MIRROR_MIN_COMPARABLE: 1 } }))).success).toBe(true);
    expect(await mirrorOf(core, open)).toMatchObject({ abstained: false, stance: 'wait', comparableCount: 1 });
    await core.dispose();
    await rm(dir, { recursive: true, force: true });
  });
});

