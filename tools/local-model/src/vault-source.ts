// Reads episodes, cases and sealed-prediction statuses from an existing,
// encrypted vault through the app's own store package. Read-only: it refuses
// to open a vault file that does not exist (opening would create one).

import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CaseSchema, EpisodeSchema, PredictionSchema, type Case, type Episode, type Prediction } from '@lifeos/contracts';
import { openVault, Repository } from '@lifeos/store';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { secretStoreFor } from '@lifeos/platform-desktop/node';

const VAULT_ID = /^vault_[0-9A-HJKMNP-TV-Z]{26}$/;

export interface VaultRecords {
  episodes: Episode[];
  cases: Case[];
  predictions: Prediction[];
}

export function vaultDbPath(dataDir: string, vaultId: string): string {
  return join(dataDir, 'vaults', `${vaultId}.db`);
}

function hexToKey(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]{64}$/i.test(hex)) return null;
  const key = new Uint8Array(32);
  for (let i = 0; i < 32; i++) key[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return key;
}

// The service host keeps the vault key as a 32-byte file beside the data
// (vault-<id>.key); the desktop shell keeps it in the OS key store (macOS).
export async function loadVaultKey(dataDir: string, vaultId: string): Promise<Uint8Array> {
  const keyFile = join(dataDir, `vault-${vaultId}.key`);
  if (existsSync(keyFile)) {
    const raw = await readFile(keyFile);
    if (raw.length !== 32) throw new Error('vault key file has the wrong length');
    return new Uint8Array(raw);
  }
  const store = secretStoreFor(process.platform);
  const hex = store?.get('vault', vaultId) ?? null;
  const key = hex === null ? null : hexToKey(hex);
  if (key === null) throw new Error('vault key not found in the data directory or the OS key store');
  return key;
}

export async function readVault(dataDir: string, vaultId: string): Promise<VaultRecords> {
  if (!VAULT_ID.test(vaultId)) throw new Error('vault id must look like vault_<26 characters>');
  if (!existsSync(vaultDbPath(dataDir, vaultId))) throw new Error('no vault file for that id in the data directory');
  const key = await loadVaultKey(dataDir, vaultId);
  const opened = await openVault(new NodeDbFactory(dataDir), vaultId, key, []);
  if (!opened.ok) throw new Error(`vault did not open: ${opened.error}`);
  const { db } = opened.value;
  try {
    const episodes = await new Repository(db, EpisodeSchema, 'episode', key).findAll(vaultId);
    const cases = await new Repository(db, CaseSchema, 'case', key).findAll(vaultId);
    const predictions = await new Repository(db, PredictionSchema, 'prediction', key).findAll(vaultId);
    return { episodes, cases, predictions };
  } finally {
    await db.close();
  }
}
