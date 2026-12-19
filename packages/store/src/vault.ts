import type { Db, DbFactory, Result } from '@lifeos/contracts';
import { applyMigrations, migrationMismatch, type Migration } from './migrations.js';
import { decryptAesGcm, encryptAesGcm } from './crypto.js';

export { migrationMismatch };

export type OpenError = 'WRONG_KEY' | 'UNAVAILABLE' | typeof migrationMismatch;

export interface OpenedVault {
  db: Db;
  key: Uint8Array;
}

const CANARY_PLAINTEXT = new TextEncoder().encode('lifeos-vault-key-check-v1');

interface CanaryRow {
  blob: Uint8Array;
}

async function checkCanary(db: Db, key: Uint8Array): Promise<Result<true, 'WRONG_KEY'>> {
  await db.execute('CREATE TABLE IF NOT EXISTS key_check (id INTEGER PRIMARY KEY, blob BLOB NOT NULL)');
  const rows = await db.query<CanaryRow>('SELECT blob FROM key_check WHERE id = 1');
  const row = rows[0];
  if (!row) {
    await db.execute('INSERT INTO key_check (id, blob) VALUES (1, ?)', [
      await encryptAesGcm(key, CANARY_PLAINTEXT),
    ]);
    return { ok: true, value: true };
  }
  const plain = await decryptAesGcm(key, row.blob);
  if (!plain.ok) return { ok: false, error: 'WRONG_KEY' };
  return { ok: true, value: true };
}

export async function openVault(
  factory: DbFactory,
  vaultId: string,
  key: Uint8Array,
  migrations: readonly Migration[],
): Promise<Result<OpenedVault, OpenError>> {
  const opened = await factory.open(vaultId, key);
  if (!opened.ok) return opened;
  const db = opened.value;
  const canary = await checkCanary(db, key);
  if (!canary.ok) {
    await db.close();
    return { ok: false, error: 'WRONG_KEY' };
  }
  const migrated = await applyMigrations(db, migrations);
  if (!migrated.ok) {
    await db.close();
    return { ok: false, error: migrated.error };
  }
  return { ok: true, value: { db, key } };
}
