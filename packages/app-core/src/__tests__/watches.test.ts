import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { LookupResult, Ports, SecretName } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { createLifeOs, type CoreRequest } from '../core.js';

const VAULT = `vault_${'0'.repeat(25)}W`;

interface Shared {
  keys: Map<string, Uint8Array>;
  dir: string;
}

function makePorts(shared: Shared, broker?: { run: () => Promise<LookupResult> }): Ports {
  return {
    clock: { now: () => new Date('2026-12-19T00:00:00.000Z'), timezone: () => 'UTC' },
    dbFactory: new NodeDbFactory(shared.dir),
    keyProvider: {
      async getVaultKey(vaultId: string) {
        const existing = shared.keys.get(vaultId);
        if (existing) return { ok: true as const, value: existing };
        return { ok: false as const, error: 'NOT_FOUND' as const };
      },
      async createVaultKey(vaultId: string) {
        const key = crypto.getRandomValues(new Uint8Array(32));
        shared.keys.set(vaultId, key);
        return key;
      },
      async deleteVaultKey(vaultId: string) {
        shared.keys.delete(vaultId);
      },
    },
    secretStore: {
      async has(name: SecretName) {
        void name;
        return false;
      },
      async get() {
        return null;
      },
      async set() {},
      async delete() {},
    },
    httpClient: {
      async request() {
        return { ok: false as const, error: 'NETWORK' as const };
      },
    },
    ...(broker !== undefined ? { lookupBroker: { run: () => broker.run() } } : {}),
  };
}

function brokerReturning(priceMinor: number) {
  const result: LookupResult = {
    status: 'ok',
    items: [{ price: { amountMinor: priceMinor, currency: 'USD' } }],
    observedAt: '2026-12-19T00:00:00.000Z',
    fromCache: false,
    endpointUsed: 'shop-search',
  };
  return { run: async () => result };
}

function req(method: string, path: string, body: unknown, expectedRevision?: number): CoreRequest {
  return {
    method,
    path,
    body,
    context: {
      actorId: 'actor1',
      vaultId: VAULT,
      requestId: `req-${Math.random().toString(36).slice(2)}`,
      ...(expectedRevision !== undefined ? { expectedRevision } : {}),
    },
  };
}

const CREATE_BODY = {
  caseId: `case_${'0'.repeat(25)}1`,
  subject: { modelNumber: 'X200', market: 'US', condition: 'new' },
  target: { amountMinor: 60000, currency: 'USD' },
  everyHours: 6,
  limits: { callsPerDay: 4, totalSpendUsd: 1, endDate: '2027-01-31' },
};

async function newShared(): Promise<Shared> {
  const shared: Shared = {
    keys: new Map(),
    dir: join(tmpdir(), `lifeos-watch-${Date.now()}-${Math.random().toString(36).slice(2)}`),
  };
  const ports = makePorts(shared);
  await ports.keyProvider.createVaultKey(VAULT);
  return shared;
}

describe('watch routes', () => {
  it('creates a watch with its schedule and limits', async () => {
    const shared = await newShared();
    const core = createLifeOs(makePorts(shared));
    const created = await core.handle(req('POST', '/v1/watches', CREATE_BODY));
    expect(created.success).toBe(true);
    const watch = created.data as { id: string; state: string; nextAttemptAt: string | null };
    expect(watch.state).toBe('active');
    expect(watch.nextAttemptAt).not.toBeNull();
    await core.dispose();
  });

  it('edits a target with the expected revision and rejects a stale one', async () => {
    const shared = await newShared();
    const core = createLifeOs(makePorts(shared));
    const created = await core.handle(req('POST', '/v1/watches', CREATE_BODY));
    const id = (created.data as { id: string }).id;
    const patched = await core.handle(
      req('PATCH', `/v1/watches/${id}`, { target: { amountMinor: 55000, currency: 'USD' } }, 1),
    );
    expect(patched.success).toBe(true);
    expect((patched.data as { target: { amountMinor: number } }).target.amountMinor).toBe(55000);
    const stale = await core.handle(
      req('PATCH', `/v1/watches/${id}`, { target: { amountMinor: 50000, currency: 'USD' } }, 1),
    );
    expect(stale.success).toBe(false);
    expect((stale.error as { code: string }).code).toBe('CONFLICT_STALE_REVISION');
    await core.dispose();
  });

  it('T20: after a restart the watch, its observations and its next attempt return', async () => {
    const shared = await newShared();
    const core1 = createLifeOs(makePorts(shared, brokerReturning(59000)));
    const created = await core1.handle(req('POST', '/v1/watches', CREATE_BODY));
    const id = (created.data as { id: string }).id;
    const firstCheck = await core1.handle(req('POST', `/v1/watches/${id}/check`, { requestId: 'r1' }));
    expect(firstCheck.success).toBe(true);
    await core1.dispose();

    const core2 = createLifeOs(makePorts(shared, brokerReturning(59000)));
    const again = await core2.handle(req('POST', `/v1/watches/${id}/check`, { requestId: 'r2' }));
    expect(again.success).toBe(true);
    const obs = again.data as { price: { amountMinor: number }; watchId: string };
    expect(obs.price.amountMinor).toBe(59000);
    expect(obs.watchId).toBe(id);
    await core2.dispose();
  });

  it('returns NOT_SET_UP for a check without a broker', async () => {
    const shared = await newShared();
    const core = createLifeOs(makePorts(shared));
    const created = await core.handle(req('POST', '/v1/watches', CREATE_BODY));
    const id = (created.data as { id: string }).id;
    const checked = await core.handle(req('POST', `/v1/watches/${id}/check`, { requestId: 'r3' }));
    expect(checked.success).toBe(false);
    expect((checked.error as { code: string }).code).toBe('NOT_SET_UP');
    await core.dispose();
  });

  it('rejects an unknown watch id and a body that fails validation', async () => {
    const shared = await newShared();
    const core = createLifeOs(makePorts(shared));
    const missing = await core.handle(
      req('PATCH', `/v1/watches/watch_${'9'.repeat(26)}`, { state: 'paused' }, 1),
    );
    expect(missing.success).toBe(false);
    expect((missing.error as { code: string }).code).toBe('NOT_FOUND');
    const invalid = await core.handle(req('POST', '/v1/watches', { caseId: 'nope' }));
    expect(invalid.success).toBe(false);
    expect((invalid.error as { code: string }).code).toBe('VALIDATION_FAILED');
    await core.dispose();
  });
});
