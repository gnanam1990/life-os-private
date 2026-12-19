import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { CaseSchema, DecisionSchema, OfferSchema, ScenarioSchema } from '@lifeos/contracts';
import type { Case, Decision, Offer, Scenario, SqlValue } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { openVault, Repository } from '@lifeos/store';
import { MobileDbFactory, type MobileSqliteConnection, type MobileSqliteConnector } from '../sqlite-db.js';

const NOW = '2026-12-19T00:00:00.000Z';
const WS = `ws_${'0'.repeat(25)}1`;
const VAULT_A = `vault_${'0'.repeat(25)}A`;
const VAULT_B = `vault_${'0'.repeat(25)}B`;
const CASE_ID = `case_${'0'.repeat(24)}C1`;
const OFFER_ID = `offer_${'0'.repeat(24)}F1`;
const SCN_ID = `scn_${'0'.repeat(24)}S1`;
const DEC_ID = `dec_${'0'.repeat(24)}D1`;

const dirs: string[] = [];
function tmpDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'lifeos-m20-db-'));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  while (dirs.length > 0) rmSync(dirs.pop() ?? '', { recursive: true, force: true });
});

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

function fromPluginValue(value: unknown): unknown {
  if (value instanceof Uint8Array) return Array.from(value);
  if (ArrayBuffer.isView(value)) return Array.from(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
  return value;
}

function decodeBridgeParam(value: unknown): unknown {
  if (Array.isArray(value)) return Uint8Array.from(value as number[]);
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (record['type'] === 'Buffer' && Array.isArray(record['data'])) return Uint8Array.from(record['data'] as number[]);
    const keys = Object.keys(record);
    if (keys.length > 0 && keys.every((key) => /^\d+$/.test(key))) {
      const bytes = keys
        .map((key) => [Number(key), record[key]] as const)
        .sort((a, b) => a[0] - b[0])
        .map(([, byte]) => byte);
      if (bytes.every((byte) => typeof byte === 'number')) return Uint8Array.from(bytes as number[]);
    }
  }
  return value;
}

class BridgeBackedConnection implements MobileSqliteConnection {
  readonly runParams: unknown[][] = [];
  private backing: import('@lifeos/contracts').Db | null = null;

  constructor(
    private readonly dir: string,
    private readonly database: string,
    private readonly cipherVersion: string | null = '4.9.0 community',
  ) {}

  private async db(): Promise<import('@lifeos/contracts').Db> {
    if (this.backing === null) {
      const opened = await new NodeDbFactory(this.dir).open(this.database, new Uint8Array(32));
      if (!opened.ok) throw new Error('backing database unavailable');
      this.backing = opened.value;
    }
    return this.backing;
  }

  async open(): Promise<void> {
    await this.db();
  }

  async close(): Promise<void> {
    await this.backing?.close();
    this.backing = null;
  }

  async query(statement: string, values: unknown[] = []): Promise<{ values?: unknown[] }> {
    if (statement.trim().toUpperCase() === 'PRAGMA CIPHER_VERSION') {
      return { values: this.cipherVersion === null ? [] : [{ cipher_version: this.cipherVersion }] };
    }
    const rows = await (await this.db()).query<Record<string, unknown>>(statement, values.map(decodeBridgeParam) as SqlValue[]);
    return { values: rows.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, fromPluginValue(v)]))) };
  }

  async run(statement: string, values: unknown[] = []): Promise<{ changes?: { changes?: number } }> {
    this.runParams.push(values);
    const out = await (await this.db()).execute(statement, values.map(decodeBridgeParam) as SqlValue[]);
    return { changes: { changes: out.rowsAffected } };
  }

  async execute(statements: string): Promise<{ changes?: { changes?: number } }> {
    let affected = 0;
    for (const statement of statements.split(';').map((s) => s.trim()).filter((s) => s.length > 0)) {
      affected += (await (await this.db()).execute(statement)).rowsAffected;
    }
    return { changes: { changes: affected } };
  }

  async beginTransaction(): Promise<void> {
    await (await this.db()).execute('BEGIN');
  }

  async commitTransaction(): Promise<void> {
    await (await this.db()).execute('COMMIT');
  }

  async rollbackTransaction(): Promise<void> {
    await (await this.db()).execute('ROLLBACK');
  }
}

class BridgeBackedConnector implements MobileSqliteConnector {
  readonly secretCalls: string[] = [];
  readonly connectionModes = new Map<string, string[]>();
  private readonly createdDatabases = new Set<string>();
  private readonly encryptedDatabases = new Set<string>();
  private readonly connections = new Map<string, BridgeBackedConnection>();

  constructor(private readonly dir: string, private readonly cipherVersion: string | null = '4.9.0 community') {}

  async isSecretStored(): Promise<{ result: boolean }> {
    return { result: this.secretCalls.length > 0 };
  }

  async setEncryptionSecret(passphrase: string): Promise<void> {
    this.secretCalls.push(passphrase);
  }

  async isDatabase(database: string): Promise<{ result: boolean }> {
    return { result: this.createdDatabases.has(database) };
  }

  async isDatabaseEncrypted(database: string): Promise<{ result: boolean }> {
    return { result: this.encryptedDatabases.has(database) };
  }

  async createConnection(database: string, _encrypted: boolean, mode: string): Promise<MobileSqliteConnection> {
    this.connectionModes.set(database, [...(this.connectionModes.get(database) ?? []), mode]);
    this.createdDatabases.add(database);
    if (mode === 'encryption' || mode === 'secret') this.encryptedDatabases.add(database);
    const connection = new BridgeBackedConnection(this.dir, database, this.cipherVersion);
    this.connections.set(database, connection);
    return connection;
  }

  async isConnection(database: string): Promise<{ result: boolean }> {
    return { result: this.connections.has(database) };
  }

  connectionFor(database: string): BridgeBackedConnection | undefined {
    return this.connections.get(database);
  }

  async retrieveConnection(database: string): Promise<MobileSqliteConnection> {
    const connection = this.connections.get(database);
    if (!connection) throw new Error('connection missing');
    return connection;
  }

  async closeConnection(database: string): Promise<void> {
    await this.connections.get(database)?.close();
    this.connections.delete(database);
  }
}

function mobileFactory(dir: string): { factory: MobileDbFactory; connector: BridgeBackedConnector } {
  const connector = new BridgeBackedConnector(dir);
  return { factory: new MobileDbFactory(connector), connector };
}

async function openMobileVault(factory: MobileDbFactory, vaultId: string, key: Uint8Array) {
  const opened = await openVault(factory, vaultId, key, []);
  expect(opened.ok).toBe(true);
  if (!opened.ok) throw new Error('vault did not open');
  return opened.value;
}

describe('mobile SQLite driver repository suite', () => {
  it('encrypts connection at the SQLCipher layer and stores no passphrase in web storage', async () => {
    const localWrites: string[] = [];
    const backing = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => backing.get(key) ?? null,
        setItem: (key: string, value: string) => {
          localWrites.push(key);
          backing.set(key, value);
        },
        removeItem: (key: string) => backing.delete(key),
      },
    });
    const dir = tmpDir();
    const { factory, connector } = mobileFactory(dir);
    const key = crypto.getRandomValues(new Uint8Array(32));
    const opened = await openMobileVault(factory, VAULT_A, key);
    await opened.db.close();
    expect(connector.connectionModes.get(`lifeos_${VAULT_A}`)).toEqual(['no-encryption', 'encryption']);
    expect(connector.secretCalls).toHaveLength(1);
    expect(connector.secretCalls[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(localWrites).toEqual([]);
    expect(backing.size).toBe(0);
  });

  it('refuses to open a database when SQLCipher is not the linked SQLite implementation', async () => {
    const dir = tmpDir();
    const connector = new BridgeBackedConnector(dir, null);
    const opened = await new MobileDbFactory(connector).open('nocipher', new Uint8Array(32));
    expect(opened).toEqual({ ok: false, error: 'UNAVAILABLE' });
  });

  it('passes the repository close-and-reopen suite with case, offer, scenario and decision intact', async () => {
    const dir = tmpDir();
    const key = crypto.getRandomValues(new Uint8Array(32));
    const first = await openMobileVault(mobileFactory(dir).factory, VAULT_A, key);
    const theCase = sampleCase(CASE_ID, VAULT_A);
    const offer = sampleOffer(VAULT_A);
    const scenario = sampleScenario(VAULT_A);
    const decision = sampleDecision(VAULT_A);
    await new Repository(first.db, CaseSchema, 'case', first.key).create(theCase, { requestId: 'req-c' });
    await new Repository(first.db, OfferSchema, 'offer', first.key).create(offer, { requestId: 'req-o' });
    await new Repository(first.db, ScenarioSchema, 'scenario', first.key).create(scenario, { requestId: 'req-s' });
    await new Repository(first.db, DecisionSchema, 'decision', first.key).create(decision, { requestId: 'req-d' });
    await first.db.close();

    const reopened = await openMobileVault(mobileFactory(dir).factory, VAULT_A, key);
    expect(await new Repository(reopened.db, CaseSchema, 'case', reopened.key).findById(VAULT_A, CASE_ID)).toEqual(theCase);
    expect(await new Repository(reopened.db, OfferSchema, 'offer', reopened.key).findAll(VAULT_A)).toEqual([offer]);
    expect(await new Repository(reopened.db, ScenarioSchema, 'scenario', reopened.key).findAll(VAULT_A)).toEqual([scenario]);
    expect(await new Repository(reopened.db, DecisionSchema, 'decision', reopened.key).findAll(VAULT_A)).toEqual([decision]);
    await reopened.db.close();
  });

  it('passes the repository stale-revision and idempotent-write suite', async () => {
    const dir = tmpDir();
    const key = crypto.getRandomValues(new Uint8Array(32));
    const opened = await openMobileVault(mobileFactory(dir).factory, VAULT_A, key);
    const repo = new Repository(opened.db, CaseSchema, 'case', opened.key);
    const created = await repo.create(sampleCase(CASE_ID, VAULT_A), { requestId: 'req-create' });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const updated = await repo.update({ ...created.value, state: 'waiting' }, { requestId: 'req-update', expectedRevision: 1 });
    expect(updated.ok).toBe(true);
    if (updated.ok) expect(updated.value.revision).toBe(2);
    const stale = await repo.update({ ...created.value, state: 'done' }, { requestId: 'req-stale', expectedRevision: 1 });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error).toBe('CONFLICT_STALE_REVISION');
    const replay = await repo.update({ ...created.value, state: 'watching' }, { requestId: 'req-update', expectedRevision: 1 });
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(replay.value.state).toBe('waiting');
    await opened.db.close();
  });

  it('keeps vault rows isolated and rejects a wrong vault key after reopen', async () => {
    const dir = tmpDir();
    const keyA = crypto.getRandomValues(new Uint8Array(32));
    const keyB = crypto.getRandomValues(new Uint8Array(32));
    const openA = await openMobileVault(mobileFactory(dir).factory, VAULT_A, keyA);
    const openB = await openMobileVault(mobileFactory(dir).factory, VAULT_B, keyB);
    const written = await new Repository(openA.db, CaseSchema, 'case', openA.key).create(sampleCase(CASE_ID, VAULT_A), { requestId: 'req-a' });
    expect(written.ok).toBe(true);
    expect(await new Repository(openB.db, CaseSchema, 'case', openB.key).findAll(VAULT_B)).toEqual([]);
    await openA.db.close();
    await openB.db.close();

    const wrong = crypto.getRandomValues(new Uint8Array(32));
    const bad = await openVault(mobileFactory(dir).factory, VAULT_A, wrong, []);
    expect(bad).toEqual({ ok: false, error: 'WRONG_KEY' });
    const good = await openVault(mobileFactory(dir).factory, VAULT_A, keyA, []);
    expect(good.ok).toBe(true);
    if (good.ok) await good.value.db.close();
  });

  it('stores encrypted blobs through the native bridge and rolls failed transactions back', async () => {
    const dir = tmpDir();
    const key = crypto.getRandomValues(new Uint8Array(32));
    const { factory, connector } = mobileFactory(dir);
    const opened = await openMobileVault(factory, VAULT_A, key);
    await opened.db.execute('CREATE TABLE blob_probe (id TEXT PRIMARY KEY, payload BLOB NOT NULL)');
    const bytes = crypto.getRandomValues(new Uint8Array(96));
    await opened.db.execute('INSERT INTO blob_probe (id, payload) VALUES (?, ?)', ['one', bytes]);
    const rows = await opened.db.query<{ payload: Uint8Array }>('SELECT payload FROM blob_probe WHERE id = ?', ['one']);
    expect(rows[0]?.payload).toEqual(bytes);
    const androidWrite = connector.connectionFor(`lifeos_${VAULT_A}`)?.runParams.at(-1);
    expect(androidWrite?.[1]).toMatchObject({ type: 'Buffer' });
    expect((androidWrite?.[1] as { data: number[] }).data).toEqual(Array.from(bytes));

    await expect(
      opened.db.transaction(async (tx) => {
        await tx.execute('INSERT INTO blob_probe (id, payload) VALUES (?, ?)', ['two', bytes]);
        throw new Error('abort write');
      }),
    ).rejects.toThrow('abort write');
    expect(await opened.db.query('SELECT id FROM blob_probe WHERE id = ?', ['two'])).toEqual([]);
    await opened.db.close();
  });

  it('uses the iOS index-keyed blob representation required by the installed SQLite plugin', async () => {
    const dir = tmpDir();
    const connector = new BridgeBackedConnector(dir);
    const factory = new MobileDbFactory(connector, { platform: 'ios' });
    const opened = await factory.open('bridgeios', new Uint8Array(32));
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    const bytes = Uint8Array.from([0, 1, 2, 250]);
    await opened.value.execute('CREATE TABLE blob_probe (id TEXT PRIMARY KEY, payload BLOB NOT NULL)');
    await opened.value.execute('INSERT INTO blob_probe (id, payload) VALUES (?, ?)', ['one', bytes]);
    const raw = connector.connectionFor('lifeos_bridgeios')?.runParams.at(-1)?.[1] as Record<string, number>;
    expect(Object.keys(raw)).toEqual(['0', '1', '2', '3']);
    expect(raw).toEqual({ 0: 0, 1: 1, 2: 2, 3: 250 });
    const rows = await opened.value.query<{ payload: Uint8Array }>('SELECT payload FROM blob_probe WHERE id = ?', ['one']);
    expect(rows[0]?.payload).toEqual(bytes);
    await opened.value.close();
  });
});
