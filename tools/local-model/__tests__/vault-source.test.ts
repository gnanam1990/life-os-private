import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { CaseSchema, EpisodeSchema } from '@lifeos/contracts';
import { openVault, Repository } from '@lifeos/store';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { buildDataset } from '../src/dataset.js';
import { readVault, vaultDbPath } from '../src/vault-source.js';

const VAULT = `vault_${'D'.repeat(26)}`;
const WS = `ws_${'E'.repeat(26)}`;
const pad = (n: number) => String(n).padStart(26, '0');
const at = (n: number) => new Date(Date.UTC(2026, 5, 1) + n * 3_600_000).toISOString();

const dirs: string[] = [];
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
});

async function vaultWithEpisodes(): Promise<string> {
  const dataDir = await mkdtemp(join(tmpdir(), 'lifeos-kit-'));
  dirs.push(dataDir);
  const key = new Uint8Array(randomBytes(32));
  await writeFile(join(dataDir, `vault-${VAULT}.key`), key);
  const opened = await openVault(new NodeDbFactory(dataDir), VAULT, key, []);
  if (!opened.ok) throw new Error('vault did not open');
  const { db } = opened.value;
  const cases = new Repository(db, CaseSchema, 'case', key);
  const episodes = new Repository(db, EpisodeSchema, 'episode', key);
  for (const n of [1, 2, 3]) {
    await cases.create(
      CaseSchema.parse({
        id: `case_${pad(n)}`,
        workspaceId: WS,
        template: 'buy_or_wait',
        state: 'done',
        objective: `objective ${n}`,
        currency: 'USD',
        lockedItemIds: [],
        missing: [],
        vaultId: VAULT,
        revision: 1,
        createdAt: at(n),
        updatedAt: at(n),
      }),
      { requestId: `case-${n}` },
    );
    await episodes.create(
      EpisodeSchema.parse({
        id: `ep_${pad(n)}`,
        caseId: `case_${pad(n)}`,
        alternatives: ['buy now', 'wait'],
        firstChoice: n === 2 ? 'wait' : 'buy now',
        finalChoice: null,
        changeReason: null,
        expectedOutcome: null,
        observedOutcome: null,
        permissions: { retrieval: true, evaluation: true, training: n !== 3, export: false, action_evidence: false },
        eligible: true,
        revokedAt: null,
        vaultId: VAULT,
        workspaceId: WS,
        revision: 1,
        createdAt: at(n),
        updatedAt: at(n),
      }),
      { requestId: `episode-${n}` },
    );
  }
  await db.close();
  return dataDir;
}

describe('readVault (integration with the encrypted store)', () => {
  it('reads episodes and cases from a real vault and feeds the exporter', async () => {
    const dataDir = await vaultWithEpisodes();
    const records = await readVault(dataDir, VAULT);
    expect(records.episodes.map((e) => e.id)).toEqual([1, 2, 3].map((n) => `ep_${pad(n)}`));
    expect(records.cases).toHaveLength(3);
    expect(records.predictions).toEqual([]);
    const ds = buildDataset(records.episodes, records.cases, records.predictions, { vaultId: VAULT, nowIso: at(9), heldOut: 1 });
    expect(ds.manifest.heldOutEpisodeIds).toEqual([`ep_${pad(3)}`]);
    expect(ds.manifest.trainEpisodeIds).toEqual([`ep_${pad(1)}`, `ep_${pad(2)}`]);
  });

  it('refuses a wrong key', async () => {
    const dataDir = await vaultWithEpisodes();
    await writeFile(join(dataDir, `vault-${VAULT}.key`), new Uint8Array(randomBytes(32)));
    await expect(readVault(dataDir, VAULT)).rejects.toThrow(/WRONG_KEY/);
  });

  it('refuses a malformed vault id, a missing vault and a missing key without creating anything', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'lifeos-kit-'));
    dirs.push(dataDir);
    await expect(readVault(dataDir, 'vault_../x')).rejects.toThrow(/vault id/);
    await expect(readVault(dataDir, VAULT)).rejects.toThrow(/no vault file/);
    expect(existsSync(vaultDbPath(dataDir, VAULT))).toBe(false);
    expect(await readdir(dataDir)).toEqual([]);
    const withVault = await vaultWithEpisodes();
    await rm(join(withVault, `vault-${VAULT}.key`));
    await expect(readVault(withVault, VAULT)).rejects.toThrow(/key not found/);
  });

  it('rejects a key file of the wrong length', async () => {
    const dataDir = await vaultWithEpisodes();
    await writeFile(join(dataDir, `vault-${VAULT}.key`), new Uint8Array(16));
    await expect(readVault(dataDir, VAULT)).rejects.toThrow(/wrong length/);
  });
});
