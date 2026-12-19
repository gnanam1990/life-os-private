import type { Db, Result } from '@lifeos/contracts';
import { sha256Hex } from './crypto.js';

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const migrationMismatch = 'MIGRATION_CHECKSUM_MISMATCH' as const;

interface MigrationRow {
  version: number;
  checksum: string;
}

export async function applyMigrations(
  db: Db,
  migrations: readonly Migration[],
): Promise<Result<number, typeof migrationMismatch>> {
  await db.execute(
    'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, checksum TEXT NOT NULL, applied_at TEXT NOT NULL)',
  );
  const applied = await db.query<MigrationRow>('SELECT version, checksum FROM schema_migrations ORDER BY version');
  const byVersion = new Map(applied.map((row) => [row.version, row.checksum]));
  for (const migration of [...migrations].sort((a, b) => a.version - b.version)) {
    const checksum = await sha256Hex(new TextEncoder().encode(migration.sql));
    const existing = byVersion.get(migration.version);
    if (existing !== undefined) {
      if (existing !== checksum) return { ok: false, error: migrationMismatch };
      continue;
    }
    await db.transaction(async (tx) => {
      for (const statement of migration.sql.split(';').map((part) => part.trim()).filter((part) => part !== '')) {
        await tx.execute(statement);
      }
      await tx.execute(
        'INSERT INTO schema_migrations (version, name, checksum, applied_at) VALUES (?, ?, ?, ?)',
        [migration.version, migration.name, checksum, new Date().toISOString()],
      );
    });
  }
  return { ok: true, value: migrations.length };
}
