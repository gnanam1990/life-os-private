import Database from 'better-sqlite3';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { Db, DbFactory, Result, SqlValue } from '@lifeos/contracts';

// Which connection's transaction the current async flow is inside. A nested transaction on
// the same connection runs inline instead of waiting on itself.
const activeTransaction = new AsyncLocalStorage<Database.Database>();

class SqliteDb implements Db {
  // One transaction at a time per connection. The work awaits (encryption runs between
  // statements), so without this queue a second flow's BEGIN would land inside the first one's
  // transaction and fail. Several SqliteDb wrappers can share one connection (memory driver).
  private static readonly queues = new WeakMap<Database.Database, Promise<unknown>>();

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
    if (activeTransaction.getStore() === this.inner) return work(this);
    const previous = SqliteDb.queues.get(this.inner) ?? Promise.resolve();
    const run = previous.then(
      () => this.runTransaction(work),
      () => this.runTransaction(work),
    );
    SqliteDb.queues.set(this.inner, run.catch(() => undefined));
    return run;
  }

  private async runTransaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
    return activeTransaction.run(this.inner, async () => {
      this.inner.exec('BEGIN');
      try {
        const result = await work(this);
        this.inner.exec('COMMIT');
        return result;
      } catch (error) {
        this.inner.exec('ROLLBACK');
        throw error;
      }
    });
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
