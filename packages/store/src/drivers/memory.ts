import Database from 'better-sqlite3';
import type { Db, DbFactory, Result, SqlValue } from '@lifeos/contracts';

class SqliteDb implements Db {
  constructor(
    private readonly inner: Database.Database,
    private readonly reallyClose = true,
  ) {}

  async query<T>(sql: string, params: readonly SqlValue[] = []): Promise<readonly T[]> {
    return this.inner.prepare(sql).all(...params) as T[];
  }

  async execute(sql: string, params: readonly SqlValue[] = []): Promise<{ rowsAffected: number }> {
    const result = this.inner.prepare(sql).run(...params);
    return { rowsAffected: result.changes };
  }

  async transaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
    this.inner.exec('BEGIN');
    try {
      const result = await work(this);
      this.inner.exec('COMMIT');
      return result;
    } catch (error) {
      this.inner.exec('ROLLBACK');
      throw error;
    }
  }

  async close(): Promise<void> {
    if (this.reallyClose) this.inner.close();
  }
}

export class MemoryDbFactory implements DbFactory {
  private readonly dbs = new Map<string, Database.Database>();

  async open(name: string, _key: Uint8Array): Promise<Result<Db, 'WRONG_KEY' | 'UNAVAILABLE'>> {
    let db = this.dbs.get(name);
    if (!db) {
      db = new Database(':memory:');
      this.dbs.set(name, db);
    }
    return { ok: true, value: new SqliteDb(db, false) };
  }
}

export { SqliteDb };
