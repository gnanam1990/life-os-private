import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { Ports, SecretName } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { createLifeOs, type CoreRequest } from '../core.js';

const VAULT = `vault_${'0'.repeat(25)}X`;

function makePorts(dir: string): Ports & { keys: Map<string, Uint8Array> } {
  const keys = new Map<string, Uint8Array>();
  return {
    keys,
    clock: { now: () => new Date('2026-12-19T00:00:00.000Z'), timezone: () => 'UTC' },
    dbFactory: new NodeDbFactory(dir),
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
  };
}

function req(method: string, path: string, body?: unknown): CoreRequest {
  return {
    method,
    path,
    ...(body !== undefined ? { body } : {}),
    context: { actorId: 'actor1', vaultId: VAULT, requestId: `req-${Math.random().toString(36).slice(2)}` },
  };
}

async function setup() {
  const dir = join(tmpdir(), `lifeos-ws-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const ports = makePorts(dir);
  await ports.keyProvider.createVaultKey(VAULT);
  return createLifeOs(ports);
}

describe('workspace and grant routes', () => {
  it('creates a template workspace and lists it', async () => {
    const core = await setup();
    const created = await core.handle(req('POST', '/v1/workspaces', { template: 'office', name: 'Office', modelRoute: 'states_only' }));
    expect(created.success).toBe(true);
    const listed = await core.handle(req('GET', '/v1/workspaces'));
    expect((listed.data as unknown[]).length).toBe(1);
    await core.dispose();
  });

  it('W18: a custom workspace validates fields in code and starts empty', async () => {
    const core = await setup();
    const bad = await core.handle(
      req('POST', '/v1/workspaces', { template: 'custom', name: 'Mine', modelRoute: 'none', customFields: [{ name: 'x', type: 'sql' }] }),
    );
    expect(bad.success).toBe(false);
    const good = await core.handle(
      req('POST', '/v1/workspaces', { template: 'custom', name: 'Mine', modelRoute: 'none', customFields: [{ name: 'asset_name', type: 'text' }] }),
    );
    expect(good.success).toBe(true);
    expect((good.data as { fields: string[] }).fields).toEqual(['asset_name']);
    await core.dispose();
  });

  it('creates a grant between two workspaces and revoking lists derivations', async () => {
    const core = await setup();
    const a = await core.handle(req('POST', '/v1/workspaces', { template: 'office', name: 'Office', modelRoute: 'states_only' }));
    const b = await core.handle(req('POST', '/v1/workspaces', { template: 'family', name: 'Family', modelRoute: 'states_only' }));
    const wsA = (a.data as { id: string }).id;
    const wsB = (b.data as { id: string }).id;
    const created = await core.handle(
      req('POST', '/v1/grants', {
        fromWorkspaceId: wsA,
        toWorkspaceId: wsB,
        field: 'busy_intervals',
        purpose: 'family scheduling',
        expiresAt: '2027-01-01T00:00:00.000Z',
      }),
    );
    expect(created.success).toBe(true);
    const grantId = (created.data as { id: string }).id;
    const removed = await core.handle(req('DELETE', `/v1/grants/${grantId}`));
    expect(removed.success).toBe(true);
    expect(removed.data).toEqual({ invalidatedPlans: [], invalidatedAlerts: [] });
    await core.dispose();
  });

  it('refuses a grant for an unknown workspace or a past expiry', async () => {
    const core = await setup();
    const a = await core.handle(req('POST', '/v1/workspaces', { template: 'office', name: 'Office', modelRoute: 'states_only' }));
    const wsA = (a.data as { id: string }).id;
    const missing = await core.handle(
      req('POST', '/v1/grants', {
        fromWorkspaceId: wsA,
        toWorkspaceId: `ws_${'9'.repeat(26)}`,
        field: 'busy_intervals',
        purpose: 'x',
        expiresAt: '2027-01-01T00:00:00.000Z',
      }),
    );
    expect((missing.error as { code: string }).code).toBe('NOT_FOUND');
    const past = await core.handle(
      req('POST', '/v1/grants', {
        fromWorkspaceId: wsA,
        toWorkspaceId: wsA,
        field: 'busy_intervals',
        purpose: 'x',
        expiresAt: '2020-01-01T00:00:00.000Z',
      }),
    );
    expect((past.error as { code: string }).code).toBe('VALIDATION_FAILED');
    await core.dispose();
  });
});
