import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { Ports, SecretName } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { createLifeOs, type CoreRequest } from '../core.js';

const VAULT = `vault_${'0'.repeat(25)}P`;
const WS = `ws_${'0'.repeat(25)}1`;

function makePorts(dir: string): Ports {
  const keys = new Map<string, Uint8Array>();
  return {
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
    context: { actorId: 'prof_actor', vaultId: VAULT, workspaceId: WS, requestId: `req-${Math.random().toString(36).slice(2)}` },
  };
}

const PREPARE_BODY = {
  caseId: `case_${'0'.repeat(25)}1`,
  level: 'external_commitment',
  kind: 'send_message',
  target: 'provider support',
  details: { amountMinor: 42000, merchant: 'Acme' },
  ttlSeconds: 3600,
};

async function setup() {
  const dir = join(tmpdir(), `lifeos-act-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const ports = makePorts(dir);
  await ports.keyProvider.createVaultKey(VAULT);
  return createLifeOs(ports);
}

describe('action routes', () => {
  it('prepare creates an action awaiting approval with hash and expiry', async () => {
    const core = await setup();
    const prepared = await core.handle(req('POST', '/v1/actions/prepare', PREPARE_BODY));
    expect(prepared.success).toBe(true);
    const payload = prepared.data as { action: { id: string; state: string; proposalHash: string }; details: Record<string, unknown> };
    expect(payload.action.state).toBe('awaiting_approval');
    expect(payload.action.proposalHash).toMatch(/^[0-9a-f]{64}$/);
    expect(payload.details['amountMinor']).toBe(42000);
    await core.dispose();
  });

  it('a restricted kind has no action type', async () => {
    const core = await setup();
    const restricted = await core.handle(req('POST', '/v1/actions/prepare', { ...PREPARE_BODY, kind: 'trade' }));
    expect(restricted.success).toBe(false);
    expect((restricted.error as { message: string }).message).toContain('restricted');
    await core.dispose();
  });

  it('approve advances to authorized; a stale revision or wrong role fails; reject and handoff work', async () => {
    const core = await setup();
    const prepared = await core.handle(req('POST', '/v1/actions/prepare', PREPARE_BODY));
    const id = (prepared.data as { action: { id: string } }).action.id;

    const impersonated = await core.handle(req('POST', `/v1/actions/${id}/approve`, { approverId: 'prof_actor_viewer', expectedRevision: 1 }));
    expect(impersonated.success).toBe(false);
    expect((impersonated.error as { code: string }).code).toBe('SCOPE_DENIED');

    const stale = await core.handle(req('POST', `/v1/actions/${id}/approve`, { approverId: 'prof_actor', expectedRevision: 9 }));
    expect(stale.success).toBe(false);

    const approved = await core.handle(req('POST', `/v1/actions/${id}/approve`, { approverId: 'prof_actor', expectedRevision: 1 }));
    expect(approved.success).toBe(true);
    const approvedPayload = approved.data as { action: { state: string }; authorizationId: string };
    expect(approvedPayload.action.state).toBe('authorized');
    expect(approvedPayload.authorizationId).toMatch(/^auth_[0-9a-f]{16}$/);

    const noAuth = await core.handle(req('POST', `/v1/actions/${id}/handoff`, { channel: 'mail' }));
    expect(noAuth.success).toBe(false);

    const handoff = await core.handle(req('POST', `/v1/actions/${id}/handoff`, { channel: 'mail', authorizationId: approvedPayload.authorizationId }));
    const handoffPayload = handoff.data as { action: { state: string }; handoff: { state: string; waitingFor: string } };
    expect(handoffPayload.action.state).toBe('sending');
    expect(handoffPayload.handoff.waitingFor).toBe('evidence');

    const status = await core.handle(req('GET', `/v1/actions/${id}`));
    expect((status.data as { state: string }).state).toBe('sending');
    const inbox = await core.handle(req('GET', '/v1/actions'));
    expect((inbox.data as { inbox: unknown[] }).inbox).toHaveLength(0);
    await core.dispose();
  });

  it('illegal transitions are rejected: approve after reject fails', async () => {
    const core = await setup();
    const prepared = await core.handle(req('POST', '/v1/actions/prepare', PREPARE_BODY));
    const id = (prepared.data as { action: { id: string } }).action.id;
    const noReason = await core.handle(req('POST', `/v1/actions/${id}/reject`, {}));
    expect(noReason.success).toBe(false);
    expect((noReason.error as { code: string }).code).toBe('VALIDATION_FAILED');
    const rejected = await core.handle(req('POST', `/v1/actions/${id}/reject`, { reason: 'no' }));
    expect((rejected.data as { state: string }).state).toBe('rejected');
    const inbox = await core.handle(req('GET', '/v1/actions'));
    expect((inbox.data as { inbox: unknown[] }).inbox).toHaveLength(0);
    const approve = await core.handle(req('POST', `/v1/actions/${id}/approve`, { approverId: 'prof_actor', expectedRevision: 2 }));
    expect(approve.success).toBe(false);
    await core.dispose();
  });
});
