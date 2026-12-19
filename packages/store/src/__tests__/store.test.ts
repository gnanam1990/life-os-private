import { describe, expect, it } from 'vitest';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { CaseSchema, DecisionSchema, OfferSchema, ScenarioSchema } from '@lifeos/contracts';
import type { Case, Decision, Offer, Scenario } from '@lifeos/contracts';
import { MemoryDbFactory } from '../drivers/memory.js';
import { NodeDbFactory } from '../drivers/node.js';
import { Repository, migrationMismatch, openVault } from '../index.js';
import type { Migration } from '../migrations.js';

const NOW = '2026-12-19T00:00:00.000Z';
const WS = `ws_${'0'.repeat(25)}1`;
const VAULT_A = `vault_${'0'.repeat(25)}A`;
const VAULT_B = `vault_${'0'.repeat(25)}B`;

function stamp<T extends object>(record: T, vaultId: string): T & { vaultId: string; revision: number; createdAt: string; updatedAt: string } {
  return { ...record, vaultId, revision: 1, createdAt: NOW, updatedAt: NOW };
}

function sampleCase(id: string, vaultId: string): Case {
  return stamp(
    {
      id,
      workspaceId: WS,
      template: 'repair_or_replace',
      state: 'open',
      objective: 'Fix or replace the washer',
      currency: 'USD',
      lockedItemIds: [],
      missing: [],
    },
    vaultId,
  );
}

const CASE_ID = `case_${'0'.repeat(24)}C1`;
const OFFER_ID = `offer_${'0'.repeat(24)}F1`;
const SCN_ID = `scn_${'0'.repeat(24)}S1`;
const DEC_ID = `dec_${'0'.repeat(24)}D1`;

function sampleOffer(vaultId: string): Offer {
  return stamp(
    {
      id: OFFER_ID,
      caseId: CASE_ID,
      title: 'Washer X200',
      price: { value: { amountMinor: 64000, currency: 'USD' }, label: 'observed' },
      delivery: { value: { amountMinor: 6000, currency: 'USD' }, label: 'observed' },
      installation: { value: null, label: 'missing' },
      discount: { value: null, label: 'missing' },
      seller: 'shop',
      condition: 'new',
      rating: null,
      reviewCount: null,
      url: 'https://shop.invalid/x200',
      match: 'exact',
      excluded: false,
      sourceEndpoint: 'monid.search',
      fetchedAt: NOW,
      runId: 'run_1',
    },
    vaultId,
  );
}

function sampleScenario(vaultId: string): Scenario {
  return stamp(
    {
      id: SCN_ID,
      caseId: CASE_ID,
      optionId: 'replace',
      removedComponentIds: [],
      remaining: { amountMinor: 29000, currency: 'USD' },
      state: 'fits',
      withdrawnReason: null,
    },
    vaultId,
  );
}

function sampleDecision(vaultId: string): Decision {
  return stamp(
    {
      id: DEC_ID,
      caseId: CASE_ID,
      choice: 'replace',
      reason: 'repair too costly',
      checkInDate: '2027-01-19',
      isException: false,
      decidedAt: NOW,
      outcome: null,
      outcomeDate: null,
    },
    vaultId,
  );
}

const MIGRATIONS: Migration[] = [
  { version: 1, name: 'records', sql: 'CREATE TABLE t_records_probe (id TEXT PRIMARY KEY)' },
  { version: 2, name: 'ids', sql: 'CREATE TABLE t_ids_probe (request_id TEXT PRIMARY KEY)' },
];

describe('vault isolation', () => {
  it('a record written through vault A cannot be read through vault B', async () => {
    const factory = new MemoryDbFactory();
    const keyA = crypto.getRandomValues(new Uint8Array(32));
    const keyB = crypto.getRandomValues(new Uint8Array(32));
    const openA = await openVault(factory, VAULT_A, keyA, MIGRATIONS);
    const openB = await openVault(factory, VAULT_B, keyB, MIGRATIONS);
    expect(openA.ok).toBe(true);
    expect(openB.ok).toBe(true);
    if (!openA.ok || !openB.ok) return;
    const casesA = new Repository(openA.value.db, CaseSchema, 'case', openA.value.key);
    const casesB = new Repository(openB.value.db, CaseSchema, 'case', openB.value.key);
    const written = await casesA.create(sampleCase(CASE_ID, VAULT_A), { requestId: 'req-1' });
    expect(written.ok).toBe(true);
    expect(await casesB.findById(VAULT_B, CASE_ID)).toBeNull();
    expect(await casesB.findAll(VAULT_B)).toHaveLength(0);
    await openA.value.db.close();
    await openB.value.db.close();
  });
});

describe('revisions and idempotent writes', () => {
  it('a stale revision is rejected and a repeated request ID returns the first result', async () => {
    const factory = new MemoryDbFactory();
    const key = crypto.getRandomValues(new Uint8Array(32));
    const open = await openVault(factory, VAULT_A, key, MIGRATIONS);
    expect(open.ok).toBe(true);
    if (!open.ok) return;
    const repo = new Repository(open.value.db, CaseSchema, 'case', open.value.key);
    const first = await repo.create(sampleCase(CASE_ID, VAULT_A), { requestId: 'req-create' });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const updated = await repo.update(
      { ...first.value, state: 'waiting', revision: first.value.revision + 1 },
      { requestId: 'req-update', expectedRevision: 1 },
    );
    expect(updated.ok).toBe(true);
    const stale = await repo.update(
      { ...first.value, state: 'done', revision: 5 },
      { requestId: 'req-stale', expectedRevision: 1 },
    );
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error).toBe('CONFLICT_STALE_REVISION');
    const again = await repo.update(
      { ...first.value, state: 'watching', revision: 4 },
      { requestId: 'req-update', expectedRevision: 1 },
    );
    expect(again.ok).toBe(true);
    if (again.ok) expect(again.value.state).toBe('waiting');
    expect((await repo.findById(VAULT_A, CASE_ID))?.state).toBe('waiting');
    await open.value.db.close();
  });

  it('every accepted edit advances the revision, so an edit from an old snapshot is rejected', async () => {
    const factory = new MemoryDbFactory();
    const key = crypto.getRandomValues(new Uint8Array(32));
    const open = await openVault(factory, VAULT_A, key, MIGRATIONS);
    if (!open.ok) return;
    const repo = new Repository(open.value.db, CaseSchema, 'case', open.value.key);
    const first = await repo.create(sampleCase(CASE_ID, VAULT_A), { requestId: 'req-c2' });
    if (!first.ok) return;
    // Even a caller that forgets to bump the revision cannot leave it unchanged.
    const edit = await repo.update({ ...first.value, state: 'waiting' }, { requestId: 'req-u2', expectedRevision: 1 });
    expect(edit.ok).toBe(true);
    if (edit.ok) expect(edit.value.revision).toBe(2);
    const replayOld = await repo.update({ ...first.value, state: 'done' }, { requestId: 'req-u3', expectedRevision: 1 });
    expect(replayOld.ok).toBe(false);
    await open.value.db.close();
  });

  it('a repeated successful delete replays its original success', async () => {
    const factory = new MemoryDbFactory();
    const key = crypto.getRandomValues(new Uint8Array(32));
    const open = await openVault(factory, VAULT_A, key, MIGRATIONS);
    if (!open.ok) return;
    const repo = new Repository(open.value.db, CaseSchema, 'case', open.value.key);
    await repo.create(sampleCase(CASE_ID, VAULT_A), { requestId: 'req-c3' });
    const first = await repo.delete(CASE_ID, { requestId: 'req-d3', expectedRevision: 1 });
    expect(first.ok).toBe(true);
    const again = await repo.delete(CASE_ID, { requestId: 'req-d3', expectedRevision: 1 });
    expect(again.ok).toBe(true);
    await open.value.db.close();
  });

  it('a payload copied from another record of the same type fails authentication', async () => {
    const factory = new MemoryDbFactory();
    const key = crypto.getRandomValues(new Uint8Array(32));
    const open = await openVault(factory, VAULT_A, key, MIGRATIONS);
    if (!open.ok) return;
    const repo = new Repository(open.value.db, CaseSchema, 'case', open.value.key);
    const OTHER = `case_${'0'.repeat(24)}C2`;
    await repo.create(sampleCase(CASE_ID, VAULT_A), { requestId: 'req-c4' });
    await repo.create({ ...sampleCase(OTHER, VAULT_A), objective: 'substituted' }, { requestId: 'req-c5' });
    // A local actor copies one row's ciphertext over the other's.
    const rows = await open.value.db.query<{ id: string; payload: Uint8Array }>('SELECT id, payload FROM records_case ORDER BY id');
    const a = rows.find((r) => r.id === CASE_ID);
    const b = rows.find((r) => r.id === OTHER);
    if (!a || !b) throw new Error('rows missing');
    await open.value.db.execute('UPDATE records_case SET payload = ? WHERE id = ?', [b.payload, CASE_ID]);
    // The substituted row no longer authenticates: it is absent, never wrong.
    expect(await repo.findById(VAULT_A, CASE_ID)).toBeNull();
    expect((await repo.findById(VAULT_A, OTHER))?.objective).toBe('substituted');
    await open.value.db.close();
  });
});

describe('migrations', () => {
  it('a changed migration checksum aborts start-up', async () => {
    const factory = new MemoryDbFactory();
    const key = crypto.getRandomValues(new Uint8Array(32));
    const open = await openVault(factory, VAULT_A, key, MIGRATIONS);
    expect(open.ok).toBe(true);
    if (!open.ok) return;
    await open.value.db.close();
    const tampered: Migration[] = [
      { version: 1, name: 'records', sql: 'CREATE TABLE t_records_probe (id TEXT PRIMARY KEY, extra TEXT)' },
      MIGRATIONS[1] as Migration,
    ];
    const reopened = await openVault(factory, VAULT_A, key, tampered);
    expect(reopened.ok).toBe(false);
    if (!reopened.ok) expect(reopened.error).toBe(migrationMismatch);
  });
});

describe('close and reopen (T20 at storage level)', () => {
  it('restores a case with its offers, scenarios and decision', async () => {
    const dir = join(tmpdir(), `lifeos-store-test-${Date.now()}`);
    const key = crypto.getRandomValues(new Uint8Array(32));
    const open = await openVault(new NodeDbFactory(dir), VAULT_A, key, []);
    expect(open.ok).toBe(true);
    if (!open.ok) return;
    const theCase = sampleCase(CASE_ID, VAULT_A);
    const offer = sampleOffer(VAULT_A);
    const scenario = sampleScenario(VAULT_A);
    const decision = sampleDecision(VAULT_A);
    await new Repository(open.value.db, CaseSchema, 'case', open.value.key).create(theCase, { requestId: 'req-c' });
    await new Repository(open.value.db, OfferSchema, 'offer', open.value.key).create(offer, { requestId: 'req-o' });
    await new Repository(open.value.db, ScenarioSchema, 'scenario', open.value.key).create(scenario, { requestId: 'req-s' });
    await new Repository(open.value.db, DecisionSchema, 'decision', open.value.key).create(decision, { requestId: 'req-d' });
    await open.value.db.close();

    const reopened = await openVault(new NodeDbFactory(dir), VAULT_A, key, []);
    expect(reopened.ok).toBe(true);
    if (!reopened.ok) return;
    expect(await new Repository(reopened.value.db, CaseSchema, 'case', reopened.value.key).findById(VAULT_A, CASE_ID)).toEqual(theCase);
    expect(await new Repository(reopened.value.db, OfferSchema, 'offer', reopened.value.key).findAll(VAULT_A)).toEqual([offer]);
    expect(await new Repository(reopened.value.db, ScenarioSchema, 'scenario', reopened.value.key).findAll(VAULT_A)).toEqual([scenario]);
    expect(await new Repository(reopened.value.db, DecisionSchema, 'decision', reopened.value.key).findAll(VAULT_A)).toEqual([decision]);
    await reopened.value.db.close();
    await rm(dir, { recursive: true, force: true });
  });
});

describe('encrypted driver', () => {
  it('the wrong key fails to open the file', async () => {
    const dir = join(tmpdir(), `lifeos-store-key-${Date.now()}`);
    const key = crypto.getRandomValues(new Uint8Array(32));
    const wrong = crypto.getRandomValues(new Uint8Array(32));
    const open = await openVault(new NodeDbFactory(dir), VAULT_A, key, []);
    expect(open.ok).toBe(true);
    if (!open.ok) return;
    await open.value.db.close();
    const bad = await openVault(new NodeDbFactory(dir), VAULT_A, wrong, []);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toBe('WRONG_KEY');
    await rm(dir, { recursive: true, force: true });
  });
});
