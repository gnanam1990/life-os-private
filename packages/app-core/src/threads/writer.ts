import {
  MessagePartSchema,
  type ErrorCode,
  type Message,
  type MessagePart,
  type MessageStatus,
  type ThreadEvent,
} from '@lifeos/contracts';
import type { CopyTableKey } from '@lifeos/core';
import type { ThreadStore } from '@lifeos/store';
import type { ThreadDeps } from './deps.js';

// Writes the parts of one app message, one at a time, and emits an event for each. The
// streaming unit is the part (CHAT-UI 1.8): every part is validated against the contract,
// stored, then announced. A stopped reply takes no new parts.

export type PartInput = MessagePart extends infer P ? (P extends { id: string } ? Omit<P, 'id'> : never) : never;

// Codes a "Try again" can fix; the others need the owner to change something first.
const RETRYABLE: ReadonlySet<string> = new Set(['SOURCE_UNAVAILABLE', 'RATE_LIMITED', 'INTERNAL', 'NOT_SET_UP', 'CONFLICT_STALE_REVISION']);

export function isRetryable(code: string): boolean {
  return RETRYABLE.has(code);
}

export async function emit(
  deps: ThreadDeps,
  store: ThreadStore,
  vaultId: string,
  event: Omit<ThreadEvent, 'cursor'>,
): Promise<ThreadEvent> {
  const stored = await store.appendEvent(vaultId, event);
  deps.bus.publish(vaultId, event.threadId, { type: 'event', event: stored });
  return stored;
}

export interface RetryData {
  intent: string;
  refs: Record<string, string>;
  text: string;
  sourceIds: string[];
}

export class ReplyWriter {
  private replaceNext: string | null;
  readonly written: MessagePart[] = [];

  constructor(
    private readonly deps: ThreadDeps,
    private readonly store: ThreadStore,
    readonly vaultId: string,
    readonly threadId: string,
    readonly messageId: string,
    private readonly isStopped: () => boolean,
    // Retry: the first part written replaces this (failed) part in place.
    replacePartId: string | null = null,
  ) {
    this.replaceNext = replacePartId;
  }

  stopped(): boolean {
    return this.isStopped();
  }

  private event(kind: ThreadEvent['kind'], payload: ThreadEvent['payload']): Omit<ThreadEvent, 'cursor'> {
    return { threadId: this.threadId, messageId: this.messageId, kind, at: this.deps.nowIso(), payload };
  }

  /** Validate, store and announce one part. Returns null when the reply was stopped. */
  async add(input: PartInput): Promise<MessagePart | null> {
    if (this.stopped()) return null;
    const id = this.replaceNext ?? this.deps.newId('part');
    const parsed = MessagePartSchema.safeParse({ ...input, id });
    if (!parsed.success) throw new Error(`invalid ${input.kind} part`);
    const part = parsed.data;
    const replacing = this.replaceNext;
    this.replaceNext = null;
    const written = await this.store.updateMessage(this.vaultId, this.messageId, (m) => ({
      ...m,
      parts: replacing !== null ? m.parts.map((p) => (p.id === replacing ? part : p)) : [...m.parts, part],
      updatedAt: this.deps.nowIso(),
    }));
    if (!written.ok) throw new Error(`part write failed: ${written.error}`);
    this.written.push(part);
    await emit(this.deps, this.store, this.vaultId, this.event(replacing !== null ? 'part.updated' : 'part.added', { part }));
    return part;
  }

  /** Replace a part already written (a step moving from running to done). */
  async update(part: MessagePart): Promise<MessagePart> {
    const parsed = MessagePartSchema.parse(part);
    const written = await this.store.updateMessage(this.vaultId, this.messageId, (m) => ({
      ...m,
      parts: m.parts.map((p) => (p.id === parsed.id ? parsed : p)),
      updatedAt: this.deps.nowIso(),
    }));
    if (!written.ok) throw new Error(`part update failed: ${written.error}`);
    await emit(this.deps, this.store, this.vaultId, this.event('part.updated', { part: parsed }));
    return parsed;
  }

  line(key: CopyTableKey, refs: Record<string, string> = {}): Promise<MessagePart | null> {
    return this.add({ kind: 'line', origin: 'code', key, refs });
  }

  /** An error part; a retryable one keeps what is needed to run the same work again. */
  async fail(code: ErrorCode, retry: RetryData | null): Promise<MessagePart | null> {
    const retryable = retry !== null && isRetryable(code);
    const part = await this.add({ kind: 'error', code, retryable });
    if (part !== null && retryable) await this.store.putRetry(this.vaultId, part.id, { messageId: this.messageId, data: retry });
    return part;
  }
}

/** Move a message to a final status; a stopped message stays stopped. */
export async function finish(
  deps: ThreadDeps,
  store: ThreadStore,
  vaultId: string,
  message: Pick<Message, 'id' | 'threadId'>,
  status: MessageStatus,
): Promise<Message | null> {
  let changed = false;
  const written = await store.updateMessage(vaultId, message.id, (m) => {
    if (m.status === 'stopped' || m.status === status) return m;
    changed = true;
    return { ...m, status, updatedAt: deps.nowIso() };
  });
  if (!written.ok) return null;
  if (changed) {
    await emit(deps, store, vaultId, { threadId: message.threadId, messageId: message.id, kind: 'message.status', at: deps.nowIso(), payload: { status: written.value.status } });
  }
  return written.value;
}
