import type { Message, MessagePart, MessageStatus, Thread, ThreadEvent, ThreadStreamFrame } from '@lifeos/contracts';

// The state of one open thread and the pure rules that change it. The hook (use-thread.ts)
// feeds it loads, stream frames and the owner's own sends; nothing here does I/O, so every
// rule (duplicate suppression, reset, optimistic send, reconcile by request id) is tested.

/** An owner message shown before the core stored it. `localId` is never sent anywhere. */
export interface PendingSend {
  localId: string;
  requestId: string;
  text: string;
  attachments: readonly { sourceId: string; mime: string }[];
  previewShown?: true | undefined;
  state: 'sending' | 'not_delivered';
  createdAt: string;
}

export interface ThreadState {
  thread: Thread | null;
  messages: readonly Message[];
  hasMore: boolean;
  cursor: string | null;
  /** Cursors already applied; an event seen twice changes nothing. */
  applied: ReadonlySet<string>;
  pending: readonly PendingSend[];
  /** Set when a reset frame asks for a reload; the hook reloads and clears it. */
  needsReload: boolean;
  /** Set when the stream bound the thread to a case; the hook re-reads the thread row. */
  needsThreadRead: boolean;
}

export const EMPTY_THREAD_STATE: ThreadState = {
  thread: null,
  messages: [],
  hasMore: false,
  cursor: null,
  applied: new Set(),
  pending: [],
  needsReload: false,
  needsThreadRead: false,
};

export type ThreadAction =
  | { type: 'loaded'; thread: Thread; messages: readonly Message[]; hasMore: boolean; cursor?: string | null | undefined }
  | { type: 'older'; messages: readonly Message[]; hasMore: boolean }
  | { type: 'frames'; frames: readonly ThreadStreamFrame[]; cursor?: string | undefined }
  | { type: 'send'; pending: PendingSend }
  | { type: 'sent'; requestId: string }
  | { type: 'send_failed'; requestId: string }
  | { type: 'resend'; requestId: string }
  | { type: 'message'; message: Message }
  | { type: 'thread'; thread: Thread };

function bySeq(a: Message, b: Message): number {
  return a.seq - b.seq;
}

/** Inserts or replaces messages by id and keeps the list in seq order. */
export function mergeMessages(current: readonly Message[], incoming: readonly Message[]): Message[] {
  const map = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) map.set(m.id, m);
  return [...map.values()].sort(bySeq);
}

const STATUS_RANK: Readonly<Record<Message['status'], number>> = { pending: 0, running: 1, complete: 2, stopped: 2, failed: 2 };

/** How far a copy of a message has come: its status first, then how many parts it holds. */
function progress(m: Message): number {
  return STATUS_RANK[m.status] * 10_000 + m.parts.length;
}

/** An owner send is reconciled once the stored message with its request id is known. */
function dropReconciled(pending: readonly PendingSend[], messages: readonly Message[]): PendingSend[] {
  const stored = new Set(messages.filter((m) => m.role === 'owner').map((m) => m.requestId));
  return pending.filter((p) => !stored.has(p.requestId));
}

function upsertPart(parts: readonly MessagePart[], part: MessagePart): MessagePart[] {
  const i = parts.findIndex((p) => p.id === part.id);
  if (i === -1) return [...parts, part];
  return parts.map((p, j) => (j === i ? part : p));
}

function applyEvent(messages: readonly Message[], event: ThreadEvent): readonly Message[] {
  const payload = event.payload;
  if ('message' in payload) return mergeMessages(messages, [payload.message]);
  return messages.map((m) => {
    if (m.id !== event.messageId) return m;
    if ('part' in payload) return { ...m, parts: upsertPart(m.parts, payload.part), updatedAt: event.at };
    return { ...m, status: payload.status as MessageStatus, updatedAt: event.at };
  });
}

/** The case a part points at: a case card, a generated board, or a code line naming a case. */
function caseOfPart(part: MessagePart): string | null {
  if (part.kind === 'openui') return part.caseId;
  if (part.kind === 'card' && part.ref.kind === 'case') return part.ref.id;
  if (part.kind === 'line' && 'refs' in part && part.refs !== undefined) {
    const ref = (part.refs as Record<string, unknown>)['case'];
    return typeof ref === 'string' ? ref : null;
  }
  return null;
}

function partsOfFrame(frame: ThreadStreamFrame): readonly MessagePart[] {
  if (frame.type !== 'event') return [];
  const payload = frame.event.payload;
  if ('part' in payload) return [payload.part as MessagePart];
  if ('message' in payload) return payload.message.parts;
  return [];
}

// The core binds a thread to the case its reply opened; the stream carries the parts, not the
// thread row, so the first part naming a case binds it here, and the hook then re-reads the
// thread row (its title and revision changed too).
function bindOpenedCase(thread: Thread | null, frames: readonly ThreadStreamFrame[]): Thread | null {
  if (thread === null || thread.caseId !== null) return thread;
  for (const frame of frames) {
    for (const part of partsOfFrame(frame)) {
      const caseId = caseOfPart(part);
      if (caseId !== null) return { ...thread, caseId };
    }
  }
  return thread;
}

// A thread never loses its case. A snapshot read on the server before the reply opened the case
// can land after the stream bound it; it must not unbind it.
function keepBoundCase(current: Thread | null, snapshot: Thread): Thread {
  if (snapshot.caseId !== null || current === null || current.id !== snapshot.id || current.caseId === null) return snapshot;
  return { ...snapshot, caseId: current.caseId };
}

export function threadReducer(state: ThreadState, action: ThreadAction): ThreadState {
  switch (action.type) {
    case 'loaded': {
      // A snapshot read right after a send can be older than frames the stream already applied;
      // a message keeps whichever copy is further along.
      const known = new Map(state.messages.map((m) => [m.id, m]));
      const messages = mergeMessages(
        [],
        action.messages.map((m) => {
          const mine = known.get(m.id);
          return mine !== undefined && progress(mine) > progress(m) ? mine : m;
        }),
      );
      // The server binds the thread before it writes the part that names the case, so one read
      // after that part arrives sees the binding; no further read is asked for.
      const thread = keepBoundCase(state.thread, action.thread);
      // The stream opens from this cursor: events stored after the snapshot was read are replayed,
      // not lost. A cursor the stream already reached is never moved back.
      const cursor = state.cursor ?? action.cursor ?? null;
      return { ...state, thread, messages, cursor, hasMore: action.hasMore, needsReload: false, needsThreadRead: false, pending: dropReconciled(state.pending, messages) };
    }
    case 'older':
      return { ...state, messages: mergeMessages(state.messages, action.messages), hasMore: action.hasMore };
    case 'frames': {
      let { messages, cursor, needsReload } = state;
      const applied = new Set(state.applied);
      for (const frame of action.frames) {
        if (frame.type === 'heartbeat') continue;
        if (frame.type === 'reset') {
          needsReload = true;
          cursor = frame.cursor;
          continue;
        }
        if (applied.has(frame.event.cursor)) continue;
        applied.add(frame.event.cursor);
        messages = applyEvent(messages, frame.event);
        cursor = frame.event.cursor;
      }
      if (action.cursor !== undefined) cursor = action.cursor;
      const thread = bindOpenedCase(state.thread, action.frames);
      const needsThreadRead = state.needsThreadRead || (thread !== state.thread && thread !== null);
      return { ...state, thread, messages, cursor, applied, needsReload, needsThreadRead, pending: dropReconciled(state.pending, messages) };
    }
    case 'send':
      return { ...state, pending: [...state.pending, action.pending] };
    case 'sent':
      return state;
    case 'send_failed':
      return { ...state, pending: state.pending.map((p) => (p.requestId === action.requestId ? { ...p, state: 'not_delivered' } : p)) };
    case 'resend':
      return { ...state, pending: state.pending.map((p) => (p.requestId === action.requestId ? { ...p, state: 'sending' } : p)) };
    case 'message': {
      const messages = mergeMessages(state.messages, [action.message]);
      return { ...state, messages, pending: dropReconciled(state.pending, messages) };
    }
    case 'thread':
      return { ...state, thread: action.thread };
  }
}

/** True while any reply is still being written: the stream (or the poll) stays fast. */
export function isRunning(messages: readonly Message[]): boolean {
  return messages.some((m) => m.role === 'app' && (m.status === 'pending' || m.status === 'running'));
}

/** The reply still running, if any: the composer's Stop button stops this one. */
export function runningReply(messages: readonly Message[]): Message | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m !== undefined && m.role === 'app' && (m.status === 'pending' || m.status === 'running')) return m;
  }
  return null;
}

/** Narrow an unknown stream item to a thread frame (case events and junk are ignored). */
export function asThreadFrame(value: unknown): ThreadStreamFrame | null {
  if (typeof value !== 'object' || value === null) return null;
  const type = (value as { type?: unknown }).type;
  if (type === 'heartbeat' || type === 'reset') {
    return typeof (value as { cursor?: unknown }).cursor === 'string' ? (value as ThreadStreamFrame) : null;
  }
  if (type === 'event') {
    const event = (value as { event?: unknown }).event;
    if (typeof event !== 'object' || event === null) return null;
    const e = event as Partial<ThreadEvent>;
    return typeof e.cursor === 'string' && typeof e.messageId === 'string' && typeof e.kind === 'string' && typeof e.payload === 'object'
      ? (value as ThreadStreamFrame)
      : null;
  }
  return null;
}
