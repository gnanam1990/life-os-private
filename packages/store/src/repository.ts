import type { Db, Result } from '@lifeos/contracts';
import type { ZodType } from 'zod';
import { decryptAesGcm, encryptAesGcm } from './crypto.js';

export type WriteError = 'CONFLICT_STALE_REVISION' | 'NOT_FOUND' | 'VALIDATION' | 'WRONG_KEY';

export interface WriteOptions {
  requestId: string;
  expectedRevision?: number;
}

interface RecordRow {
  id: string;
  vault_id: string;
  revision: number;
  payload: Uint8Array;
}

interface RequestRow {
  result: Uint8Array;
}

interface HasShape {
  id: string;
  vaultId: string;
  revision: number;
}

export class Repository<T extends HasShape> {
  private readonly table: string;

  constructor(
    private readonly db: Db,
    private readonly schema: ZodType<T>,
    typeName: string,
    private readonly key: Uint8Array,
  ) {
    this.table = `records_${typeName.replaceAll('-', '_')}`;
  }

  async ensureTable(): Promise<void> {
    await this.db.execute(
      `CREATE TABLE IF NOT EXISTS ${this.table} (id TEXT PRIMARY KEY, vault_id TEXT NOT NULL, revision INTEGER NOT NULL, payload BLOB NOT NULL)`,
    );
    await this.db.execute(
      'CREATE TABLE IF NOT EXISTS request_ids (request_id TEXT PRIMARY KEY, result BLOB NOT NULL)',
    );
  }

  private async encode(record: T): Promise<Uint8Array> {
    return encryptAesGcm(this.key, new TextEncoder().encode(JSON.stringify(record)));
  }

  private async decode(row: RecordRow): Promise<T | null> {
    const plain = await decryptAesGcm(this.key, row.payload);
    if (!plain.ok) return null;
    const parsed = this.schema.safeParse(JSON.parse(new TextDecoder().decode(plain.value)));
    return parsed.success ? parsed.data : null;
  }

  private async replay(requestId: string): Promise<Result<T, WriteError> | null> {
    const rows = await this.db.query<RequestRow>('SELECT result FROM request_ids WHERE request_id = ?', [requestId]);
    const row = rows[0];
    if (!row) return null;
    const plain = await decryptAesGcm(this.key, row.result);
    if (!plain.ok) return { ok: false, error: 'WRONG_KEY' };
    return { ok: true, value: JSON.parse(new TextDecoder().decode(plain.value)) as T };
  }

  private async remember(requestId: string, record: T): Promise<void> {
    await this.db.execute('INSERT INTO request_ids (request_id, result) VALUES (?, ?)', [
      requestId,
      await this.encode(record),
    ]);
  }

  async create(record: T, options: WriteOptions): Promise<Result<T, WriteError>> {
    await this.ensureTable();
    const replayed = await this.replay(options.requestId);
    if (replayed) return replayed;
    const parsed = this.schema.safeParse(record);
    if (!parsed.success) return { ok: false, error: 'VALIDATION' };
    const value = structuredClone(parsed.data);
    await this.db.execute(`INSERT INTO ${this.table} (id, vault_id, revision, payload) VALUES (?, ?, ?, ?)`, [
      value.id,
      value.vaultId,
      value.revision,
      await this.encode(value),
    ]);
    await this.remember(options.requestId, value);
    return { ok: true, value };
  }

  async update(record: T, options: WriteOptions & { expectedRevision: number }): Promise<Result<T, WriteError>> {
    await this.ensureTable();
    const replayed = await this.replay(options.requestId);
    if (replayed) return replayed;
    const parsed = this.schema.safeParse(record);
    if (!parsed.success) return { ok: false, error: 'VALIDATION' };
    const rows = await this.db.query<RecordRow>(`SELECT revision FROM ${this.table} WHERE id = ?`, [record.id]);
    const current = rows[0];
    if (!current) return { ok: false, error: 'NOT_FOUND' };
    if (current.revision !== options.expectedRevision) return { ok: false, error: 'CONFLICT_STALE_REVISION' };
    const value = structuredClone(parsed.data);
    await this.db.execute(`UPDATE ${this.table} SET revision = ?, payload = ? WHERE id = ?`, [
      value.revision,
      await this.encode(value),
      value.id,
    ]);
    await this.remember(options.requestId, value);
    return { ok: true, value };
  }

  async delete(id: string, options: WriteOptions & { expectedRevision: number }): Promise<Result<true, WriteError>> {
    await this.ensureTable();
    const rows = await this.db.query<RecordRow>(`SELECT revision FROM ${this.table} WHERE id = ?`, [id]);
    const current = rows[0];
    if (!current) return { ok: false, error: 'NOT_FOUND' };
    if (current.revision !== options.expectedRevision) return { ok: false, error: 'CONFLICT_STALE_REVISION' };
    await this.db.execute(`DELETE FROM ${this.table} WHERE id = ?`, [id]);
    return { ok: true, value: true };
  }

  async findById(vaultId: string, id: string): Promise<T | null> {
    await this.ensureTable();
    const rows = await this.db.query<RecordRow>(
      `SELECT id, vault_id, revision, payload FROM ${this.table} WHERE id = ? AND vault_id = ?`,
      [id, vaultId],
    );
    const row = rows[0];
    return row ? this.decode(row) : null;
  }

  async findAll(vaultId: string): Promise<T[]> {
    await this.ensureTable();
    const rows = await this.db.query<RecordRow>(
      `SELECT id, vault_id, revision, payload FROM ${this.table} WHERE vault_id = ? ORDER BY id`,
      [vaultId],
    );
    const out: T[] = [];
    for (const row of rows) {
      const decoded = await this.decode(row);
      if (decoded) out.push(decoded);
    }
    return out;
  }
}
