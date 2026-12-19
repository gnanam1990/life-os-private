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

describe('memory routes', () => {
  it('first choice, final, patch, list and revoke', async () => {
    const dir = join(tmpdir(), `lifeos-ep-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    const ports = makePorts(dir);
    await ports.keyProvider.createVaultKey(VAULT);
    const core = await createLifeOs(ports);

    const created = await core.handle(req('POST', '/v1/cases', { template: 'repair_or_replace', objective: 'washer broken', currency: 'USD' }));
    expect(created.success).toBe(true);
    const initial = await core.handle(req('GET', '/v1/memory/episodes'));
    const id = ((initial.data as { id: string }[])[0] as { id: string }).id;

    const first = await core.handle(req('POST', `/v1/decisions/${id}/first-choice`, { firstChoice: 'repair' }));
    expect((first.data as { episode: { firstChoice: string }; evaluation: { scored: boolean } }).episode.firstChoice).toBe('repair');
    expect((first.data as { evaluation: { scored: boolean } }).evaluation.scored).toBe(false);

    const final = await core.handle(req('POST', `/v1/decisions/${id}/final`, { finalChoice: 'replace', changeReason: 'repair cost too high', reviewDate: '2027-01-19' }));
    expect((final.data as { finalChoice: string }).finalChoice).toBe('replace');

    const patched = await core.handle(req('PATCH', `/v1/memory/episodes/${id}`, { observedOutcome: 'working since replacement' }));
    expect((patched.data as { observedOutcome: string }).observedOutcome).toContain('working');

    const list = await core.handle(req('GET', '/v1/memory/episodes'));
    expect((list.data as unknown[]).length).toBe(1);

    const revoked = await core.handle(req('POST', `/v1/episodes/${id}/revoke`, { permissions: ['retrieval'] }));
    expect(revoked.success).toBe(true);
    expect((revoked.data as { retrievalBlocked: boolean }).retrievalBlocked).toBe(true);

    const afterRevoke = await core.handle(req('GET', '/v1/memory/episodes'));
    expect((afterRevoke.data as unknown[]).length).toBe(0);

    const patchAfterRevoke = await core.handle(req('PATCH', `/v1/memory/episodes/${id}`, { observedOutcome: 'x' }));
    expect(patchAfterRevoke.success).toBe(false);
    await core.dispose();
  });
});
