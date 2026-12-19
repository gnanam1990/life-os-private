import {
  MessageSchema,
  ThreadEventSchema,
  ThreadLinkSchema,
  ThreadSchema,
  type Db,
  type Message,
  type Result,
  type Thread,
  type ThreadEvent,
  type ThreadLink,
  type ThreadLinkObjectType,
} from '@lifeos/contracts';
import { decryptAesGcm, encryptAesGcm } from '../crypto.js';

// Storage for chat threads (docs/design/CHAT-UI.md 3.1 to 3.2). Every payload is validated
// against its contract schema at this boundary, on write and on read, and encrypted with the
// vault key bound to its row. Thread revision counts the owner's edits (title, pin, archive,
// workspace); activity fields (last message, unread count, case binding by code) change
// without advancing it, so a reply landing never makes the owner's next edit stale.

export type ThreadWriteError = 'CONFLICT_STALE_REVISION' | 'NOT_FOUND' | 'VALIDATION' | 'WRONG_KEY';

// Events kept per thread; older ones are dropped and a client behind them gets a reset frame.
export const THREAD_EVENTS_KEPT = 500;

interface PayloadRow {
  id: string;
  vault_id: string;
  payload: Uint8Array;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface ThreadListQuery {
  workspaceId?: string;
  archived: boolean;
  offset: number;
  limit: number;
}

export interface EventsSince {
  events: ThreadEvent[];
  // True when the cursor is older than the oldest event still held: reload, then continue.
  reset: boolean;
  latest: string;
}

export interface RetryRecord {
  messageId: string;
  data: unknown;
}

export class ThreadStore {
  private tail: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly db: Db,
    private readonly key: Uint8Array,
  ) {}

  // Writes run one after another so read-modify-write updates never interleave.
  private serial<T>(work: () => Promise<T>): Promise<T> {
    const run = this.tail.then(work, work);
    this.tail = run.catch(() => undefined);
    return run;
  }

  private async seal(table: string, id: string, vaultId: string, value: unknown): Promise<Uint8Array> {
    return encryptAesGcm(this.key, encoder.encode(JSON.stringify(value)), encoder.encode(`${table} ${id} ${vaultId}`));
  }

  private async open(table: string, row: PayloadRow): Promise<unknown> {
    const plain = await decryptAesGcm(this.key, row.payload, encoder.encode(`${table} ${row.id} ${row.vault_id}`));
    if (!plain.ok) return null;
    try {
      return JSON.parse(decoder.decode(plain.value)) as unknown;
    } catch {
      return null;
    }
  }

  private async openThread(row: PayloadRow): Promise<Thread | null> {
    const parsed = ThreadSchema.safeParse(await this.open('threads', row));
    return parsed.success ? parsed.data : null;
  }

  private async openMessage(row: PayloadRow): Promise<Message | null> {
    const parsed = MessageSchema.safeParse(await this.open('thread_messages', row));
    return parsed.success ? parsed.data : null;
  }

  // Idempotency: a repeated request id replays the first result.
  async replay(requestId: string): Promise<unknown> {
    const rows = await this.db.query<{ result: Uint8Array }>('SELECT result FROM thread_requests WHERE request_id = ?', [requestId]);
    const row = rows[0];
    if (row === undefined) return undefined;
    const plain = await decryptAesGcm(this.key, row.result, encoder.encode(`thread_requests ${requestId}`));
    if (!plain.ok) return undefined;
    return JSON.parse(decoder.decode(plain.value)) as unknown;
  }

  private async rememberIn(tx: Db, requestId: string, result: unknown): Promise<void> {
    const sealed = await encryptAesGcm(this.key, encoder.encode(JSON.stringify(result)), encoder.encode(`thread_requests ${requestId}`));
    await tx.execute('INSERT OR IGNORE INTO thread_requests (request_id, result) VALUES (?, ?)', [requestId, sealed]);
  }

  async remember(requestId: string, result: unknown): Promise<void> {
    await this.rememberIn(this.db, requestId, result);
  }

  // ---- threads

  async createThread(thread: Thread, requestId: string): Promise<Result<Thread, ThreadWriteError>> {
    return this.serial(async () => {
      const replayed = ThreadSchema.safeParse(await this.replay(requestId));
      if (replayed.success) return { ok: true, value: (await this.getThread(replayed.data.vaultId, replayed.data.id)) ?? replayed.data };
      const parsed = ThreadSchema.safeParse(thread);
      if (!parsed.success) return { ok: false, error: 'VALIDATION' };
      const t = parsed.data;
      const sealed = await this.seal('threads', t.id, t.vaultId, t);
      try {
        await this.db.transaction(async (tx) => {
          await tx.execute(
            'INSERT INTO threads (id, vault_id, workspace_id, case_id, revision, activity_at, payload) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [t.id, t.vaultId, t.workspaceId, t.caseId, t.revision, t.lastMessageAt ?? t.createdAt, sealed],
          );
          await this.rememberIn(tx, requestId, t);
        });
      } catch {
        return { ok: false, error: 'VALIDATION' };
      }
      return { ok: true, value: t };
    });
  }

  async getThread(vaultId: string, id: string): Promise<Thread | null> {
    const rows = await this.db.query<PayloadRow>('SELECT id, vault_id, payload FROM threads WHERE id = ? AND vault_id = ?', [id, vaultId]);
    return rows[0] !== undefined ? this.openThread(rows[0]) : null;
  }

  async threadForCase(vaultId: string, caseId: string): Promise<Thread | null> {
    const rows = await this.db.query<PayloadRow>('SELECT id, vault_id, payload FROM threads WHERE case_id = ? AND vault_id = ?', [caseId, vaultId]);
    return rows[0] !== undefined ? this.openThread(rows[0]) : null;
  }

  /** Threads of a vault: pinned first, then most recent activity. */
  async listThreads(vaultId: string, query: ThreadListQuery): Promise<{ threads: Thread[]; hasMore: boolean }> {
    const rows = await this.db.query<PayloadRow>(
      'SELECT id, vault_id, payload FROM threads WHERE vault_id = ? ORDER BY activity_at DESC, id DESC',
      [vaultId],
    );
    const all: Thread[] = [];
    for (const row of rows) {
      const t = await this.openThread(row);
      if (t === null) continue;
      if (query.workspaceId !== undefined && t.workspaceId !== query.workspaceId) continue;
      if ((t.archivedAt !== null) !== query.archived) continue;
      all.push(t);
    }
    all.sort((a, b) => Number(b.pinned) - Number(a.pinned));
    return { threads: all.slice(query.offset, query.offset + query.limit), hasMore: all.length > query.offset + query.limit };
  }

  private async writeThread(tx: Db, t: Thread, expectedRevision: number | null): Promise<boolean> {
    const sealed = await this.seal('threads', t.id, t.vaultId, t);
    const sql =
      'UPDATE threads SET workspace_id = ?, case_id = ?, revision = ?, activity_at = ?, payload = ? WHERE id = ? AND vault_id = ?' +
      (expectedRevision !== null ? ' AND revision = ?' : '');
    const params = [t.workspaceId, t.caseId, t.revision, t.lastMessageAt ?? t.createdAt, sealed, t.id, t.vaultId];
    const written = await tx.execute(sql, expectedRevision !== null ? [...params, expectedRevision] : params);
    return written.rowsAffected === 1;
  }

  /** An owner edit: checked against expectedRevision, advances the revision, replayable. */
  async editThread(
    vaultId: string,
    id: string,
    change: (current: Thread) => Thread,
    options: { requestId: string; expectedRevision: number },
  ): Promise<Result<Thread, ThreadWriteError>> {
    return this.serial(async () => {
      const replayed = ThreadSchema.safeParse(await this.replay(options.requestId));
      if (replayed.success) return { ok: true, value: replayed.data };
      const current = await this.getThread(vaultId, id);
      if (current === null) return { ok: false, error: 'NOT_FOUND' };
      if (current.revision !== options.expectedRevision) return { ok: false, error: 'CONFLICT_STALE_REVISION' };
      const parsed = ThreadSchema.safeParse({ ...change(current), revision: current.revision + 1 });
      if (!parsed.success) return { ok: false, error: 'VALIDATION' };
      let stale = false;
      await this.db.transaction(async (tx) => {
        if (!(await this.writeThread(tx, parsed.data, options.expectedRevision))) {
          stale = true;
          return;
        }
        await this.rememberIn(tx, options.requestId, parsed.data);
      });
      return stale ? { ok: false, error: 'CONFLICT_STALE_REVISION' } : { ok: true, value: parsed.data };
    });
  }

  /** Activity written by code (last message, unread count, case binding): no revision change. */
  async touchThread(vaultId: string, id: string, change: (current: Thread) => Thread): Promise<Thread | null> {
    return this.serial(async () => {
      const current = await this.getThread(vaultId, id);
      if (current === null) return null;
      const parsed = ThreadSchema.safeParse({ ...change(current), revision: current.revision });
      if (!parsed.success) return null;
      await this.db.transaction((tx) => this.writeThread(tx, parsed.data, null));
      return parsed.data;
    });
  }

  async previewAccepted(vaultId: string, id: string): Promise<boolean> {
    const rows = await this.db.query<{ preview_accepted: number }>('SELECT preview_accepted FROM threads WHERE id = ? AND vault_id = ?', [id, vaultId]);
    return rows[0]?.preview_accepted === 1;
  }

  async acceptPreview(vaultId: string, id: string): Promise<void> {
    await this.db.execute('UPDATE threads SET preview_accepted = 1 WHERE id = ? AND vault_id = ?', [id, vaultId]);
  }

  // ---- messages

  /** Append with the next seq. The request receipt (if given) commits with the message. */
  async appendMessages(messages: readonly Omit<Message, 'seq'>[], receipt?: { requestId: string; result: unknown }): Promise<Result<Message[], ThreadWriteError>> {
    return this.serial(async () => {
      const first = messages[0];
      if (first === undefined) return { ok: true, value: [] };
      const rows = await this.db.query<{ seq: number | null }>('SELECT MAX(seq) AS seq FROM thread_messages WHERE thread_id = ?', [first.threadId]);
      let seq = rows[0]?.seq ?? 0;
      const out: Message[] = [];
      for (const m of messages) {
        seq += 1;
        const parsed = MessageSchema.safeParse({ ...m, seq });
        if (!parsed.success) return { ok: false, error: 'VALIDATION' };
        out.push(parsed.data);
      }
      const vaultId = await this.vaultOfThread(first.threadId);
      if (vaultId === null) return { ok: false, error: 'NOT_FOUND' };
      const sealed = await Promise.all(out.map((m) => this.seal('thread_messages', m.id, vaultId, m)));
      await this.db.transaction(async (tx) => {
        for (const [i, m] of out.entries()) {
          await tx.execute('INSERT INTO thread_messages (id, thread_id, vault_id, seq, payload) VALUES (?, ?, ?, ?, ?)', [
            m.id,
            m.threadId,
            vaultId,
            m.seq,
            sealed[i] as Uint8Array,
          ]);
        }
        if (receipt !== undefined) await this.rememberIn(tx, receipt.requestId, receipt.result);
      });
      return { ok: true, value: out };
    });
  }

  private async vaultOfThread(threadId: string): Promise<string | null> {
    const rows = await this.db.query<{ vault_id: string }>('SELECT vault_id FROM threads WHERE id = ?', [threadId]);
    return rows[0]?.vault_id ?? null;
  }

  async getMessage(vaultId: string, id: string): Promise<Message | null> {
    const rows = await this.db.query<PayloadRow>('SELECT id, vault_id, payload FROM thread_messages WHERE id = ? AND vault_id = ?', [id, vaultId]);
    return rows[0] !== undefined ? this.openMessage(rows[0]) : null;
  }

  /** Read-modify-write of one message (parts and status). Validated before it is stored. */
  async updateMessage(vaultId: string, id: string, change: (current: Message) => Message): Promise<Result<Message, ThreadWriteError>> {
    return this.serial(async () => {
      const current = await this.getMessage(vaultId, id);
      if (current === null) return { ok: false, error: 'NOT_FOUND' };
      const parsed = MessageSchema.safeParse({ ...change(current), id: current.id, threadId: current.threadId, seq: current.seq });
      if (!parsed.success) return { ok: false, error: 'VALIDATION' };
      const sealed = await this.seal('thread_messages', id, vaultId, parsed.data);
      await this.db.execute('UPDATE thread_messages SET payload = ? WHERE id = ? AND vault_id = ?', [sealed, id, vaultId]);
      return { ok: true, value: parsed.data };
    });
  }

  /** Newest page first in storage order, returned oldest to newest. `beforeSeq` is exclusive. */
  async listMessages(vaultId: string, threadId: string, options: { beforeSeq?: number; limit: number }): Promise<{ messages: Message[]; hasMore: boolean }> {
    const rows = await this.db.query<PayloadRow & { seq: number }>(
      `SELECT id, vault_id, seq, payload FROM thread_messages WHERE thread_id = ? AND vault_id = ?${options.beforeSeq !== undefined ? ' AND seq < ?' : ''} ORDER BY seq DESC LIMIT ?`,
      options.beforeSeq !== undefined ? [threadId, vaultId, options.beforeSeq, options.limit + 1] : [threadId, vaultId, options.limit + 1],
    );
    const hasMore = rows.length > options.limit;
    const messages: Message[] = [];
    for (const row of rows.slice(0, options.limit)) {
      const m = await this.openMessage(row);
      if (m !== null) messages.push(m);
    }
    return { messages: messages.reverse(), hasMore };
  }

  // ---- links

  async addLink(link: ThreadLink, vaultId: string): Promise<void> {
    const parsed = ThreadLinkSchema.parse(link);
    await this.db.execute(
      'INSERT OR IGNORE INTO thread_links (thread_id, message_id, vault_id, object_type, object_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [parsed.threadId, parsed.messageId, vaultId, parsed.objectType, parsed.objectId, parsed.createdAt],
    );
  }

  async findLinks(vaultId: string, objectType: ThreadLinkObjectType, objectId: string): Promise<ThreadLink[]> {
    const rows = await this.db.query<{ thread_id: string; message_id: string; object_type: string; object_id: string; created_at: string }>(
      'SELECT thread_id, message_id, object_type, object_id, created_at FROM thread_links WHERE vault_id = ? AND object_type = ? AND object_id = ? ORDER BY created_at, message_id',
      [vaultId, objectType, objectId],
    );
    return rows.flatMap((r) => {
      const parsed = ThreadLinkSchema.safeParse({ threadId: r.thread_id, messageId: r.message_id, objectType: r.object_type, objectId: r.object_id, createdAt: r.created_at });
      return parsed.success ? [parsed.data] : [];
    });
  }

  // ---- events

  /** Store an event and give it the next cursor. Older events beyond the kept count are dropped. */
  async appendEvent(vaultId: string, event: Omit<ThreadEvent, 'cursor'>): Promise<ThreadEvent> {
    return this.serial(async () => {
      const draft = { ...event, cursor: 'pending' };
      ThreadEventSchema.parse(draft);
      // The row id is the cursor: reserve the row, then seal the payload bound to that cursor so
      // an event copied to another position fails authentication.
      const cursor = await this.db.transaction(async (tx) => {
        await tx.execute('INSERT INTO thread_events (thread_id, vault_id, payload) VALUES (?, ?, ?)', [event.threadId, vaultId, new Uint8Array(0)]);
        const rows = await tx.query<{ cursor: number }>('SELECT last_insert_rowid() AS cursor');
        const reserved = rows[0]?.cursor ?? 0;
        const sealed = await encryptAesGcm(this.key, encoder.encode(JSON.stringify(event)), this.eventAad(event.threadId, vaultId, reserved));
        await tx.execute('UPDATE thread_events SET payload = ? WHERE cursor = ?', [sealed, reserved]);
        return reserved;
      });
      await this.prune(event.threadId, cursor);
      return ThreadEventSchema.parse({ ...event, cursor: String(cursor) });
    });
  }

  private eventAad(threadId: string, vaultId: string, cursor: number): Uint8Array {
    return encoder.encode(`thread_events ${cursor} ${threadId} ${vaultId}`);
  }

  private async prune(threadId: string, latest: number): Promise<void> {
    const counted = await this.db.query<{ n: number }>('SELECT COUNT(*) AS n FROM thread_events WHERE thread_id = ?', [threadId]);
    const n = counted[0]?.n ?? 0;
    if (n <= THREAD_EVENTS_KEPT) return;
    const cut = await this.db.query<{ cursor: number }>(
      'SELECT cursor FROM thread_events WHERE thread_id = ? ORDER BY cursor DESC LIMIT 1 OFFSET ?',
      [threadId, THREAD_EVENTS_KEPT],
    );
    const floor = cut[0]?.cursor;
    if (floor === undefined || floor >= latest) return;
    await this.db.execute('DELETE FROM thread_events WHERE thread_id = ? AND cursor <= ?', [threadId, floor]);
    await this.db.execute('INSERT OR REPLACE INTO thread_event_floor (thread_id, floor) VALUES (?, ?)', [threadId, floor]);
  }

  async latestCursor(threadId: string): Promise<string> {
    const rows = await this.db.query<{ cursor: number | null }>('SELECT MAX(cursor) AS cursor FROM thread_events WHERE thread_id = ?', [threadId]);
    return String(rows[0]?.cursor ?? 0);
  }

  /** Events after `cursor` (null: none, just the latest cursor). Cursors are decimal strings. */
  async eventsSince(vaultId: string, threadId: string, cursor: string | null, limit = 200): Promise<EventsSince> {
    const latest = await this.latestCursor(threadId);
    if (cursor === null) return { events: [], reset: false, latest };
    const after = /^\d{1,15}$/.test(cursor) ? Number.parseInt(cursor, 10) : -1;
    const floorRows = await this.db.query<{ floor: number }>('SELECT floor FROM thread_event_floor WHERE thread_id = ?', [threadId]);
    const floor = floorRows[0]?.floor ?? 0;
    if (after < 0 || after < floor || after > Number.parseInt(latest, 10)) return { events: [], reset: true, latest };
    const rows = await this.db.query<{ cursor: number; vault_id: string; payload: Uint8Array }>(
      'SELECT cursor, vault_id, payload FROM thread_events WHERE thread_id = ? AND vault_id = ? AND cursor > ? ORDER BY cursor LIMIT ?',
      [threadId, vaultId, after, limit],
    );
    const events: ThreadEvent[] = [];
    for (const row of rows) {
      const plain = await decryptAesGcm(this.key, row.payload, this.eventAad(threadId, row.vault_id, row.cursor));
      if (!plain.ok) continue;
      const parsed = ThreadEventSchema.safeParse({ ...(JSON.parse(decoder.decode(plain.value)) as object), cursor: String(row.cursor) });
      if (parsed.success) events.push(parsed.data);
    }
    return { events, reset: false, latest };
  }

  // ---- retry records for failed parts

  async putRetry(vaultId: string, partId: string, record: RetryRecord): Promise<void> {
    const sealed = await this.seal('thread_part_retry', partId, vaultId, record);
    await this.db.execute('INSERT OR REPLACE INTO thread_part_retry (part_id, message_id, payload) VALUES (?, ?, ?)', [partId, record.messageId, sealed]);
  }

  async getRetry(vaultId: string, partId: string): Promise<RetryRecord | null> {
    const rows = await this.db.query<{ part_id: string; payload: Uint8Array }>('SELECT part_id, payload FROM thread_part_retry WHERE part_id = ?', [partId]);
    const row = rows[0];
    if (row === undefined) return null;
    const value = (await this.open('thread_part_retry', { id: row.part_id, vault_id: vaultId, payload: row.payload })) as RetryRecord | null;
    return value !== null && typeof value.messageId === 'string' ? value : null;
  }

  async dropRetry(partId: string): Promise<void> {
    await this.db.execute('DELETE FROM thread_part_retry WHERE part_id = ?', [partId]);
  }
}
