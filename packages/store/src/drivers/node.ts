import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Db, DbFactory, Result } from '@lifeos/contracts';
import { SqliteDb } from './memory.js';

export class NodeDbFactory implements DbFactory {
  constructor(private readonly dataDir: string) {}

  async open(name: string, _key: Uint8Array): Promise<Result<Db, 'WRONG_KEY' | 'UNAVAILABLE'>> {
    try {
      const dir = join(this.dataDir, 'vaults');
      mkdirSync(dir, { recursive: true });
      const db = new Database(join(dir, `${name}.db`));
      db.pragma('journal_mode = WAL');
      return { ok: true, value: new SqliteDb(db) };
    } catch {
      return { ok: false, error: 'UNAVAILABLE' };
    }
  }
}
