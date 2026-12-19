import type { Db, DbFactory, Result, SqlValue } from '@lifeos/contracts';
import { hexEncode } from './binary.js';

export interface MobileSqliteConnection {
  open(): Promise<void>;
  close(): Promise<void>;
  query(statement: string, values?: unknown[]): Promise<{ values?: unknown[] }>;
  run(statement: string, values?: unknown[], transaction?: boolean): Promise<{ changes?: { changes?: number } | number }>;
  execute(statements: string): Promise<{ changes?: { changes?: number } | number }>;
  beginTransaction(): Promise<unknown>;
  commitTransaction(): Promise<unknown>;
  rollbackTransaction(): Promise<unknown>;
}

export interface MobileSqliteConnector {
  isSecretStored(): Promise<{ result?: boolean }>;
  setEncryptionSecret(passphrase: string): Promise<void>;
  isDatabase(database: string): Promise<{ result?: boolean }>;
  isDatabaseEncrypted(database: string): Promise<{ result?: boolean }>;
  createConnection(database: string, encrypted: boolean, mode: string, version: number, readonly: boolean): Promise<MobileSqliteConnection>;
  isConnection(database: string, readonly: boolean): Promise<{ result?: boolean }>;
  retrieveConnection(database: string, readonly: boolean): Promise<MobileSqliteConnection>;
  closeConnection(database: string, readonly: boolean): Promise<void>;
}

export type MobileSqlitePlatform = 'android' | 'ios';

export interface MobileDbOptions {
  encrypted?: boolean;
  randomBytes?: (length: number) => Uint8Array;
  platform?: MobileSqlitePlatform;
}

const DB_NAME = /^[A-Za-z0-9_-]{1,64}$/;
const READONLY = false;

function bridgeValue(value: SqlValue, platform: MobileSqlitePlatform): unknown {
  // Capacitor's JSON bridge cannot carry Uint8Array. Android expects the
  // plugin's Buffer envelope; iOS expects an index-keyed object. Both return
  // BLOBs as arrays of byte integers.
  if (!(value instanceof Uint8Array)) return value;
  const bytes = Array.from(value);
  if (platform === 'android') return { type: 'Buffer', data: bytes };
  return Object.fromEntries(bytes.map((byte, index) => [String(index), byte]));
}

function rowValue(value: unknown): unknown {
  if (Array.isArray(value) && value.every((v) => typeof v === 'number' && v >= 0 && v <= 255)) {
    return Uint8Array.from(value as number[]);
  }
  return value;
}

function rowsAffected(result: { changes?: { changes?: number } | number }): number {
  const changes = result.changes;
  if (typeof changes === 'number') return changes;
  return changes?.changes ?? 0;
}

class MobileSqliteDb implements Db {
  private closed = false;

  constructor(
    private readonly connection: MobileSqliteConnection,
    private readonly closeUnderlying: () => Promise<void>,
    private readonly platform: MobileSqlitePlatform,
  ) {}

  private assertOpen(): void {
    if (this.closed) throw new Error('database connection is closed');
  }

  async query<T>(sql: string, params: readonly SqlValue[] = []): Promise<readonly T[]> {
    this.assertOpen();
    const result = await this.connection.query(sql, params.map((value) => bridgeValue(value, this.platform)));
    const rows = result.values ?? [];
    return rows.map((row) => {
      if (row !== null && typeof row === 'object' && !Array.isArray(row)) {
        return Object.fromEntries(Object.entries(row as Record<string, unknown>).map(([key, value]) => [key, rowValue(value)])) as T;
      }
      return rowValue(row) as T;
    });
  }

  async execute(sql: string, params: readonly SqlValue[] = []): Promise<{ rowsAffected: number }> {
    this.assertOpen();
    if (params.length === 0 && !sql.trimStart().toUpperCase().startsWith('SELECT')) {
      const result = await this.connection.run(sql, [], false);
      return { rowsAffected: rowsAffected(result) };
    }
    const result = await this.connection.run(sql, params.map((value) => bridgeValue(value, this.platform)), false);
    return { rowsAffected: rowsAffected(result) };
  }

  async transaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
    this.assertOpen();
    await this.connection.beginTransaction();
    try {
      const result = await work(this);
      await this.connection.commitTransaction();
      return result;
    } catch (error) {
      try {
        await this.connection.rollbackTransaction();
      } catch (rollbackError) {
        throw new Error('transaction failed and rollback failed', { cause: { error, rollbackError } });
      }
      throw error;
    }
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    await this.closeUnderlying();
  }
}

export class MobileDbFactory implements DbFactory {
  private readonly encrypted: boolean;
  private readonly randomBytes: (length: number) => Uint8Array;
  private readonly platform: MobileSqlitePlatform;
  private readonly openCounts = new Map<string, number>();
  private readonly queues = new Map<string, Promise<void>>();

  constructor(
    private readonly sqlite: MobileSqliteConnector,
    options: MobileDbOptions = {},
  ) {
    this.encrypted = options.encrypted ?? true;
    this.randomBytes = options.randomBytes ?? ((length) => crypto.getRandomValues(new Uint8Array(length)));
    this.platform = options.platform ?? 'android';
  }

  private async ensureEncryptionSecret(): Promise<void> {
    if (!this.encrypted) return;
    const stored = await this.sqlite.isSecretStored();
    if (stored.result !== true) {
      // The plugin keeps this SQLCipher passphrase in the operating system's
      // protected storage. It is never written to web storage or a file.
      await this.sqlite.setEncryptionSecret(hexEncode(this.randomBytes(32)));
    }
  }

  private enqueue<T>(database: string, work: () => Promise<T>): Promise<T> {
    const prior = this.queues.get(database) ?? Promise.resolve();
    const next = prior.then(work);
    this.queues.set(
      database,
      next.then(
        () => undefined,
        () => undefined,
      ),
    );
    return next;
  }

  private async createDatabaseConnection(database: string): Promise<MobileSqliteConnection> {
    if (!this.encrypted) {
      return this.sqlite.createConnection(database, false, 'no-encryption', 1, READONLY);
    }
    const exists = await this.sqlite.isDatabase(database);
    if (exists.result !== true) {
      const bootstrap = await this.sqlite.createConnection(database, false, 'no-encryption', 1, READONLY);
      try {
        await bootstrap.open();
        await bootstrap.run('CREATE TABLE lifeos_encryption_bootstrap (id INTEGER PRIMARY KEY)', [], false);
        await bootstrap.run('DROP TABLE lifeos_encryption_bootstrap', [], false);
      } finally {
        await this.sqlite.closeConnection(database, READONLY);
      }
    }
    const encryptedState = await this.sqlite.isDatabaseEncrypted(database);
    const mode = encryptedState.result === true ? 'secret' : 'encryption';
    return this.sqlite.createConnection(database, true, mode, 1, READONLY);
  }

  private async assertSqlCipher(connection: MobileSqliteConnection): Promise<void> {
    const result = await connection.query('PRAGMA cipher_version');
    const first = result.values?.[0];
    const version = first !== null && typeof first === 'object' && !Array.isArray(first)
      ? Object.values(first as Record<string, unknown>).find((value) => typeof value === 'string' && value.length > 0)
      : undefined;
    if (version === undefined) throw new Error('SQLCipher is unavailable');
  }

  private async openCounted(database: string): Promise<Result<Db, 'WRONG_KEY' | 'UNAVAILABLE'>> {
    try {
      await this.ensureEncryptionSecret();
      const count = this.openCounts.get(database) ?? 0;
      let connection: MobileSqliteConnection;
      if (count > 0) {
        connection = await this.sqlite.retrieveConnection(database, READONLY);
      } else {
        const existing = await this.sqlite.isConnection(database, READONLY);
        connection = existing.result === true
          ? await this.sqlite.retrieveConnection(database, READONLY)
          : await this.createDatabaseConnection(database);
        try {
          await connection.open();
          if (this.encrypted) await this.assertSqlCipher(connection);
        } catch (error) {
          try {
            await this.sqlite.closeConnection(database, READONLY);
          } catch (closeError) {
            throw new Error('database open failed and cleanup failed', { cause: { error, closeError } });
          }
          throw error;
        }
      }
      this.openCounts.set(database, count + 1);
      const close = async (): Promise<void> => {
        await this.enqueue(database, async () => {
          const current = this.openCounts.get(database) ?? 0;
          if (current <= 1) {
            this.openCounts.delete(database);
            await this.sqlite.closeConnection(database, READONLY);
          } else {
            this.openCounts.set(database, current - 1);
          }
        });
      };
      return { ok: true, value: new MobileSqliteDb(connection, close, this.platform) };
    } catch {
      return { ok: false, error: 'UNAVAILABLE' };
    }
  }

  async open(name: string, _key: Uint8Array): Promise<Result<Db, 'WRONG_KEY' | 'UNAVAILABLE'>> {
    if (!DB_NAME.test(name)) return { ok: false, error: 'UNAVAILABLE' };
    const database = `lifeos_${name}`;
    return this.enqueue(database, () => this.openCounted(database));
  }
}
