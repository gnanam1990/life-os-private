import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Ports, SqlValue } from '@lifeos/contracts';
import { DecisionSchema } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { openVault, Repository } from '@lifeos/store';
import { MobileDbFactory, type MobileSqliteConnection, type MobileSqliteConnector } from '@lifeos/platform-mobile';
import { MobileKeyProvider, MobileSecretStore, type SecureStorageLike } from '@lifeos/platform-mobile';
import { composeMobile } from '../compose.js';
import { InProcessTransport } from '../transport.js';
import { runMobileCatchUp } from '../background.js';

const VAULT = 'vault_01ARZ3NDEKTSV4RRFFQ69G5FAV';

const dirs: string[] = [];
function tmpDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'lifeos-m20-shell-'));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  vi.unstubAllGlobals();
  while (dirs.length > 0) rmSync(dirs.pop() ?? '', { recursive: true, force: true });
});

class MemorySecureStorage implements SecureStorageLike {
  private readonly entries = new Map<string, string>();
  async get(options: { key: string }): Promise<{ value: string }> {
    const value = this.entries.get(options.key);
    if (value === undefined) throw new Error('Item with given key does not exist');
    return { value };
  }
  async set(options: { key: string; value: string }): Promise<{ value: boolean }> {
    this.entries.set(options.key, options.value);
    return { value: true };
  }
  async remove(options: { key: string }): Promise<{ value: boolean }> {
    this.entries.delete(options.key);
    return { value: true };
  }
  async clear(): Promise<{ value: boolean }> {
    this.entries.clear();
    return { value: true };
  }
  async keys(): Promise<{ value: string[] }> {
    return { value: [...this.entries.keys()] };
  }
  async getPlatform(): Promise<{ value: string }> {
    return { value: 'android' };
  }
}

class BridgeConnection implements MobileSqliteConnection {
  private backing: import('@lifeos/contracts').Db | null = null;
  constructor(private readonly dir: string, private readonly database: string) {}
  private async db() {
    if (!this.backing) {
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
  private values(values: unknown[]): SqlValue[] {
    return values.map((value) => {
      if (Array.isArray(value)) return Uint8Array.from(value as number[]);
      if (value !== null && typeof value === 'object') {
        const record = value as Record<string, unknown>;
        const data = record['type'] === 'Buffer' && Array.isArray(record['data']) ? record['data'] : null;
        if (data !== null) return Uint8Array.from(data as number[]);
      }
      return value;
    }) as SqlValue[];
  }
  async query(statement: string, values: unknown[] = []): Promise<{ values?: unknown[] }> {
    if (statement.trim().toUpperCase() === 'PRAGMA CIPHER_VERSION') {
      return { values: [{ cipher_version: '4.9.0 community' }] };
    }
    const rows = await (await this.db()).query<Record<string, unknown>>(statement, this.values(values));
    return {
      values: rows.map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([key, value]) => [key, value instanceof Uint8Array ? Array.from(value) : value]),
        ),
      ),
    };
  }
  async run(statement: string, values: unknown[] = []): Promise<{ changes?: { changes?: number } }> {
    const result = await (await this.db()).execute(statement, this.values(values));
    return { changes: { changes: result.rowsAffected } };
  }
  async execute(statements: string): Promise<{ changes?: { changes?: number } }> {
    let affected = 0;
    for (const statement of statements.split(';').map((s) => s.trim()).filter(Boolean)) {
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

class BridgeConnector implements MobileSqliteConnector {
  private readonly connections = new Map<string, BridgeConnection>();
  private readonly createdDatabases = new Set<string>();
  constructor(private readonly dir: string, private readonly sharedSecret: { value: string | null }) {}
  async isSecretStored(): Promise<{ result: boolean }> {
    return { result: this.sharedSecret.value !== null };
  }
  async setEncryptionSecret(passphrase: string): Promise<void> {
    this.sharedSecret.value = passphrase;
  }
  async isDatabase(database: string): Promise<{ result: boolean }> {
    return { result: this.createdDatabases.has(database) };
  }
  async isDatabaseEncrypted(): Promise<{ result: boolean }> {
    return { result: true };
  }
  async createConnection(database: string): Promise<MobileSqliteConnection> {
    this.createdDatabases.add(database);
    const connection = new BridgeConnection(this.dir, database);
    this.connections.set(database, connection);
    return connection;
  }
  async isConnection(database: string): Promise<{ result: boolean }> {
    return { result: this.connections.has(database) };
  }
  async retrieveConnection(database: string): Promise<MobileSqliteConnection> {
    const existing = this.connections.get(database);
    if (!existing) throw new Error('connection missing');
    return existing;
  }
  async closeConnection(database: string): Promise<void> {
    await this.connections.get(database)?.close();
    this.connections.delete(database);
  }
}

function installLocalStorageProbe() {
  const backing = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => backing.get(key) ?? null,
    setItem: (key: string, value: string) => backing.set(key, value),
    removeItem: (key: string) => backing.delete(key),
    key: (index: number) => [...backing.keys()][index] ?? null,
    get length() {
      return backing.size;
    },
  });
  return backing;
}

function harness(dir: string, secure: MemorySecureStorage, sharedSecret: { value: string | null }, overrides: Partial<Ports> = {}) {
  let outboundCalls = 0;
  const keyProvider = new MobileKeyProvider(secure, () => true);
  const secretStore = new MobileSecretStore(secure, () => true);
  const dbFactory = new MobileDbFactory(new BridgeConnector(dir, sharedSecret));
  const ports: Ports = {
    clock: { now: () => new Date('2026-12-19T00:00:00.000Z'), timezone: () => 'UTC' },
    dbFactory,
    keyProvider,
    secretStore,
    httpClient: {
      async request() {
        outboundCalls += 1;
        return { ok: false as const, error: 'NETWORK' as const };
      },
    },
    ...overrides,
  };
  const composed = composeMobile(ports);
  const transport = new InProcessTransport(composed, VAULT, 'owner');
  return { composed, transport, keyProvider, secretStore, dbFactory, ports, outboundCalls: () => outboundCalls };
}

function envelopeValue<T>(result: { ok: true; value: unknown } | { ok: false; error: string }): T {
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error);
  const envelope = result.value as { success: boolean; data: T; error?: { message?: string } };
  expect(envelope.success).toBe(true);
  if (!envelope.success) throw new Error(envelope.error?.message ?? 'core refused request');
  return envelope.data;
}

describe('InProcessTransport and mobile composition', () => {
  it('runs the typed-entry first case through compare, plan impact, decide and restart with no server or outbound call', async () => {
    const dir = tmpDir();
    const secure = new MemorySecureStorage();
    const sharedSecret = { value: null as string | null };
    const first = harness(dir, secure, sharedSecret);

    const created = envelopeValue<{ caseId: string }>(
      await first.transport.post('/v1/cases', { template: 'buy_or_wait', objective: 'Choose headphones', currency: 'INR' }),
    );
    expect(created.caseId.startsWith('case_')).toBe(true);

    const scenarios = envelopeValue<{ optionId: string; state: string }[]>(
      await first.transport.post(`/v1/cases/${created.caseId}/preview`, {}),
    );
    expect(scenarios.length).toBeGreaterThan(0);
    expect(scenarios.some((s) => s.optionId === 'buy' || s.optionId === 'replace' || s.optionId === 'wait')).toBe(true);

    const decision = envelopeValue<{ decisionId?: string; revision?: number }>(
      await first.transport.post(`/v1/cases/${created.caseId}/decision`, {
        choice: 'wait',
        reason: 'price is not yet right',
        checkInDate: '2027-01-19',
        isException: false,
      }),
    );
    expect(decision).toBeDefined();
    expect(first.outboundCalls()).toBe(0);
    await first.composed.dispose();

    const second = harness(dir, secure, sharedSecret);
    const reopened = envelopeValue<{ case: { id: string; objective: string }; scenarios: unknown[] }>(
      await second.transport.get(`/v1/cases/${created.caseId}`),
    );
    expect(reopened.case.id).toBe(created.caseId);
    expect(reopened.case.objective).toBe('Choose headphones');
    expect(reopened.scenarios.length).toBe(scenarios.length);
    expect(second.outboundCalls()).toBe(0);

    const keyResult = await second.keyProvider.getVaultKey(VAULT);
    expect(keyResult.ok).toBe(true);
    if (!keyResult.ok) return;
    const verifyDb = await openVault(second.dbFactory, VAULT, keyResult.value, []);
    expect(verifyDb.ok).toBe(true);
    if (!verifyDb.ok) return;
    const decisions = await new Repository(verifyDb.value.db, DecisionSchema, 'decision', verifyDb.value.key).findAll(VAULT);
    expect(decisions.map((d) => d.choice)).toEqual(['wait']);
    // Release this extra reference too, or the ref-counted connection stays open
    // and Windows cannot delete the vault file afterwards.
    await verifyDb.value.db.close();
    await second.composed.dispose();
  });

  it('stores a typed connection key in native secure storage, never in web storage, and never echoes it', async () => {
    const localStorageBacking = installLocalStorageProbe();
    const dir = tmpDir();
    const secure = new MemorySecureStorage();
    const sharedSecret = { value: null as string | null };
    const mobile = harness(dir, secure, sharedSecret);
    const typed = 'owner-typed-secret-marker';
    const write = await mobile.transport.put('/v1/connections/MONID_API_KEY', JSON.stringify({ key: typed }));
    expect(write.ok).toBe(true);
    expect(await mobile.secretStore.has('MONID_API_KEY')).toBe(true);
    const listed = envelopeValue<Record<string, boolean>>(await mobile.transport.get('/v1/connections'));
    expect(listed.MONID_API_KEY).toBe(true);
    expect(JSON.stringify(listed)).not.toContain(typed);
    for (const value of localStorageBacking.values()) expect(value).not.toContain(typed);
    expect([...localStorageBacking.keys()].some((key) => key.toLowerCase().includes('key') || key.toLowerCase().includes('secret'))).toBe(false);
    await mobile.composed.dispose();
  });

  it('catch-up checks due watches on activation and raises a notification without amounts or names', async () => {
    const dir = tmpDir();
    const notifications: { title: string; body: string; route: string }[] = [];
    let brokerCalls = 0;
    const mobile = harness(dir, new MemorySecureStorage(), { value: null }, {
      notifier: {
        async notify(note) {
          notifications.push(note);
        },
      },
      lookupBroker: {
        async run() {
          brokerCalls += 1;
          return {
            status: 'ok' as const,
            items: [{ price: { amountMinor: 45000, currency: 'INR' }, modelNumber: 'WX-1000-AB', condition: 'new', inStock: true }],
            observedAt: '2026-12-19T00:00:00.000Z',
            fromCache: false,
            endpointUsed: 'anyapi/amazon.search',
          };
        },
      },
    });
    const created = envelopeValue<{ caseId: string }>(
      await mobile.transport.post('/v1/cases', { template: 'buy_or_wait', objective: 'Washer WX-1000-AB', currency: 'INR' }),
    );
    const watch = envelopeValue<{ id: string }>(
      await mobile.transport.post('/v1/watches', {
        caseId: created.caseId,
        subject: { modelNumber: 'WX-1000-AB', market: 'IN', condition: 'new' },
        target: { amountMinor: 50000, currency: 'INR' },
        everyHours: 6,
        limits: { callsPerDay: 2, totalSpendUsd: 0.25, endDate: '2027-01-19' },
      }),
    );
    expect(watch.id.startsWith('watch_')).toBe(true);
    const outcome = await runMobileCatchUp(mobile.composed, mobile.ports, VAULT);
    expect(outcome).toEqual({ checked: 1, errors: [] });
    expect(brokerCalls).toBe(1);
    expect(notifications).toHaveLength(1);
    expect(notifications[0]?.title).toBe('Life OS');
    expect(notifications[0]?.body).toBe('A watch reached its target.');
    expect(/\d/.test(notifications[0]?.body ?? '')).toBe(false);
    await mobile.composed.dispose();
  });

  it('returns core validation failures as transport errors instead of inventing success', async () => {
    const dir = tmpDir();
    const mobile = harness(dir, new MemorySecureStorage(), { value: null });
    const result = await mobile.transport.post('/v1/cases', { template: 4 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('VALIDATION_FAILED');
    await mobile.composed.dispose();
  });
});
