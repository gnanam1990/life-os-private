// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Ports, SecretName } from '@lifeos/contracts';
import { createLifeOs, type CoreRequest, type LifeOs } from '../../../../../../packages/app-core/src/index.js';
import { MemoryDbFactory } from '../../../../../../packages/store/src/drivers/memory.js';
import type { Transport } from '../../../transport.js';
import { EvaluationMode } from '../../evaluation/evaluation-mode.js';
import { MemoryScreen } from '../memory-screen.js';

const VAULT = `vault_${'0'.repeat(25)}P`;
const WORKSPACE = `ws_${'0'.repeat(25)}1`;

afterEach(cleanup);

function makePorts(): Ports {
  const keys = new Map<string, Uint8Array>();
  return {
    clock: { now: () => new Date('2026-12-19T00:00:00.000Z'), timezone: () => 'UTC' },
    dbFactory: new MemoryDbFactory(),
    keyProvider: {
      async getVaultKey(vaultId: string) {
        const existing = keys.get(vaultId);
        if (existing !== undefined) return { ok: true as const, value: existing };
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

function request(method: string, path: string, body?: unknown): CoreRequest {
  return {
    method,
    path,
    ...(body !== undefined ? { body } : {}),
    context: {
      actorId: 'prof_actor',
      vaultId: VAULT,
      workspaceId: WORKSPACE,
      requestId: `req-${Math.random().toString(36).slice(2)}`,
    },
  };
}

function coreTransport(core: LifeOs): Transport {
  async function send(method: string, path: string, body?: unknown) {
    const response = await core.handle(request(method, path, body));
    if (!response.success) return { ok: false as const, error: response.error?.message ?? 'Request failed' };
    return { ok: true as const, value: response };
  }
  return {
    get: (path) => send('GET', path),
    post: (path, body) => send('POST', path, body),
    patch: (path, body) => send('PATCH', path, body),
    put: (path, body) => send('PUT', path, body),
  };
}

async function seedEpisode(core: LifeOs): Promise<string> {
  const created = await core.handle(request('POST', '/v1/cases', { template: 'repair_or_replace', objective: 'washer broken', currency: 'USD' }));
  expect(created.success).toBe(true);
  const listed = await core.handle(request('GET', '/v1/memory/episodes'));
  const episodes = listed.data as readonly { id: string }[];
  expect(episodes.length).toBe(1);
  return episodes[0]?.id ?? '';
}

describe('M30 real memory path', () => {
  it('saves a first choice and forgetting removes the episode through the real memory routes', async () => {
    const core = createLifeOs(makePorts());
    try {
      const episodeId = await seedEpisode(core);
      const transport = coreTransport(core);

      const evaluation = render(
        <EvaluationMode
          transport={transport}
          episodeId={episodeId}
          options={[{ id: 'repair', label: 'Repair', valid: true }]}
          prediction={{ status: 'sealed' }}
          opinions={<p>Mirror opinion</p>}
        />,
      );
      fireEvent.click(screen.getByRole('radio', { name: 'Repair' }));
      fireEvent.click(screen.getByRole('button', { name: 'Save first choice' }));
      expect(await screen.findByText('First choice saved.')).toBeTruthy();

      const afterChoice = await core.handle(request('GET', '/v1/memory/episodes'));
      expect((afterChoice.data as readonly { firstChoice?: string | null }[])[0]?.firstChoice).toBe('repair');
      evaluation.unmount();

      const finalized = await core.handle(request('POST', `/v1/decisions/${episodeId}/final`, { finalChoice: 'repair', reviewDate: '2026-12-20' }));
      expect(finalized.success).toBe(true);

      render(<MemoryScreen transport={transport} now="2026-12-19T00:00:00.000Z" />);
      expect(await screen.findByText('Based on 1 of your past decisions.')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Forget' }));
      fireEvent.click(screen.getByRole('button', { name: 'Forget this episode' }));
      expect(await screen.findByText('Forgotten. It will not be used again.')).toBeTruthy();
      expect(screen.getByText('I need more comparable decisions')).toBeTruthy();

      const afterForget = await core.handle(request('GET', '/v1/memory/episodes'));
      expect((afterForget.data as readonly unknown[]).length).toBe(0);
    } finally {
      await core.dispose();
    }
  });
});
