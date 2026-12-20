import {
  MAX_ATTACHMENTS,
  MAX_CHOICES,
  MessageIdSchema,
  OWNER_TEXT_MAX_LENGTH,
  ROUTES,
  RecordIdSchema,
  THREAD_HEARTBEAT_MS,
  THREAD_PAGE_SIZE,
  ThreadIdSchema,
  ThreadLinkObjectTypeSchema,
  ThreadSchema,
  type ApiEnvelope,
  type ChoiceIntent,
  type Message,
  type MessagePart,
  type Thread,
  type ThreadIntent,
  type ThreadStreamFrame,
} from '@lifeos/contracts';
import { caseTitle, isCopyKey, renderCopy } from '@lifeos/core';
import type { ThreadStore } from '@lifeos/store';
import { z } from 'zod';
import type { CoreRequest } from '../core.js';
import { envelopeFail as fail, envelopeOk as ok, type RequestContext, type ThreadDeps } from './deps.js';
import { runReply, type ReplyInput } from './reply.js';
import { emit, type PartInput, type RetryData } from './writer.js';

// Routes of the chat thread (CHAT-UI 3.2, D-thread-routes) and the stream behind
// Transport.subscribe. Request bodies are validated with the contract's own schemas from ROUTES.

const ENVELOPE_KEYS = ['vaultId', 'requestId'] as const;
const NEW_THREAD_TITLE = 'New conversation';
const BACKLOG_BATCH = 200;

export type StreamError = 'LOCKED' | 'SCOPE_DENIED' | 'NOT_FOUND' | 'SOURCE_UNAVAILABLE';

export interface StreamHandle {
  close(): void;
}

function requestSchema(method: string, path: string): z.ZodTypeAny {
  const spec = ROUTES.find((r) => r.method === method && r.path === path);
  if (spec === undefined) throw new Error(`no route ${method} ${path}`);
  return spec.request;
}

const BODIES = {
  createThread: requestSchema('POST', '/v1/threads'),
  patchThread: requestSchema('PATCH', '/v1/threads/{id}'),
  postMessage: requestSchema('POST', '/v1/threads/{id}/messages'),
  stop: requestSchema('POST', '/v1/threads/{id}/messages/{mid}/stop'),
  retry: requestSchema('POST', '/v1/threads/{id}/messages/{mid}/parts/{pid}/retry'),
  choice: requestSchema('POST', '/v1/threads/{id}/choices'),
};

// Hosts add envelope fields to the body (the desktop bridge adds vaultId, the service accepts
// requestId there); they are not part of the thread request.
function bodyOf(raw: unknown): unknown {
  if (raw === undefined || raw === null) return {};
  if (typeof raw !== 'object' || Array.isArray(raw)) return raw;
  const copy: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  for (const key of ENVELOPE_KEYS) delete copy[key];
  return copy;
}

const isViewer = (actorId: string): boolean => actorId.endsWith('_viewer');

interface Running {
  stopped: boolean;
  done: Promise<void>;
}

export class ThreadService {
  private readonly running = new Map<string, Running>();

  constructor(private readonly deps: ThreadDeps) {}

  /** Resolves when every reply that is running has finished. */
  async idle(): Promise<void> {
    while (this.running.size > 0) await Promise.all([...this.running.values()].map((r) => r.done));
  }

  /** Returns null when the request is for another route. */
  async route(req: CoreRequest): Promise<ApiEnvelope | null> {
    const { method, path } = req;
    if (path === '/v1/thread-links') return method === 'GET' ? this.links(req) : null;
    if (!path.startsWith('/v1/threads')) return null;
    const parts = path.split('/').slice(3); // after /v1/threads
    if (method !== 'GET' && this.deps.isLocked(req.context.vaultId)) return fail('LOCKED', 'panic lock engaged: threads are read only');
    if (method !== 'GET' && isViewer(req.context.actorId)) return fail('SCOPE_DENIED', 'a viewer cannot write to a thread');
    const store = await this.deps.store(req.context.vaultId);
    if (store === null) return fail('LOCKED', 'vault unavailable');
    if (parts.length === 0) {
      if (method === 'GET') return this.list(req, store);
      if (method === 'POST') return this.create(req, store);
      return null;
    }
    if (parts.length === 1 && parts[0] === 'unread' && method === 'GET') return this.unread(req, store);
    const threadId = parts[0] as string;
    if (!ThreadIdSchema.safeParse(threadId).success) return fail('NOT_FOUND', 'no such thread');
    const thread = await store.getThread(req.context.vaultId, threadId);
    if (thread === null) return fail('NOT_FOUND', 'no such thread');
    if (req.context.workspaceId !== undefined && req.context.workspaceId !== thread.workspaceId) {
      return fail('SCOPE_DENIED', 'this thread belongs to another workspace');
    }
    const rest = parts.slice(1).join('/');
    if (rest === '' && method === 'GET') return this.read(req, store, thread);
    if (rest === '' && method === 'PATCH') return this.patch(req, store, thread);
    if (rest === 'messages' && method === 'GET') return this.messages(req, store, thread);
    if (rest === 'messages' && method === 'POST') return this.post(req, store, thread);
    if (rest === 'events' && method === 'GET') return this.poll(req, store, thread);
    if (rest === 'choices' && method === 'POST') return this.choose(req, store, thread);
    const stop = /^messages\/(msg_[0-9A-HJKMNP-TV-Z]{26})\/stop$/.exec(rest);
    if (stop !== null && method === 'POST') return this.stop(req, store, thread, stop[1] as string);
    const retry = /^messages\/(msg_[0-9A-HJKMNP-TV-Z]{26})\/parts\/(part_[0-9A-HJKMNP-TV-Z]{26})\/retry$/.exec(rest);
    if (retry !== null && method === 'POST') return this.retry(req, store, thread, retry[1] as string, retry[2] as string);
    return fail('NOT_FOUND', 'unknown thread route');
  }

  // ---- threads

  private async list(req: CoreRequest, store: ThreadStore): Promise<ApiEnvelope> {
    const q = req.query ?? {};
    const workspace = q['workspace'] !== undefined && q['workspace'] !== '' ? q['workspace'] : req.context.workspaceId;
    const archived = q['archived'] === 'true';
    const cursor = q['cursor'];
    const offset = cursor !== undefined && /^o\d{1,9}$/.test(cursor) ? Number.parseInt(cursor.slice(1), 10) : 0;
    if (cursor !== undefined && cursor !== '' && !/^o\d{1,9}$/.test(cursor)) return fail('VALIDATION_FAILED', 'unknown cursor');
    const page = await store.listThreads(req.context.vaultId, {
      ...(workspace !== undefined ? { workspaceId: workspace } : {}),
      archived,
      offset,
      limit: THREAD_PAGE_SIZE,
    });
    return ok({ threads: page.threads, cursor: page.hasMore ? `o${offset + THREAD_PAGE_SIZE}` : null }, { total: page.threads.length });
  }

  private async create(req: CoreRequest, store: ThreadStore): Promise<ApiEnvelope> {
    const parsed = BODIES.createThread.safeParse(bodyOf(req.body));
    if (!parsed.success) return fail('VALIDATION_FAILED', 'workspaceId is required');
    const { workspaceId } = parsed.data as { workspaceId: string };
    if (req.context.workspaceId !== undefined && req.context.workspaceId !== workspaceId) {
      return fail('SCOPE_DENIED', 'the request is scoped to another workspace');
    }
    const workspace = await this.deps.workspace(req.context.vaultId, workspaceId);
    if (workspace === null) return fail('NOT_FOUND', 'no such workspace');
    const stamp = this.deps.nowIso();
    const candidate = ThreadSchema.safeParse({
      id: this.deps.newId('thr'),
      vaultId: req.context.vaultId,
      workspaceId,
      caseId: null,
      title: NEW_THREAD_TITLE,
      titleSource: 'code',
      pinned: false,
      archivedAt: null,
      lastMessageAt: null,
      unreadAppMessages: 0,
      revision: 1,
      createdAt: stamp,
      updatedAt: stamp,
    });
    if (!candidate.success) return fail('VALIDATION_FAILED', 'the vault id is not a vault');
    const written = await store.createThread(candidate.data, `thread:create:${req.context.requestId}`);
    if (!written.ok) return fail('INTERNAL', 'the thread could not be saved');
    return ok(written.value, { revision: written.value.revision });
  }

  private async read(req: CoreRequest, store: ThreadStore, thread: Thread): Promise<ApiEnvelope> {
    // The cursor is read first: a client streaming from it replays anything written while the
    // messages are read, so nothing falls between the snapshot and the stream.
    const cursor = await store.latestCursor(thread.id);
    const page = await store.listMessages(req.context.vaultId, thread.id, { limit: THREAD_PAGE_SIZE });
    // Opening a thread reads its app messages.
    const seen = thread.unreadAppMessages > 0 ? await store.touchThread(req.context.vaultId, thread.id, (t) => ({ ...t, unreadAppMessages: 0 })) : thread;
    return ok({ thread: seen ?? thread, messages: page.messages, hasMore: page.hasMore }, { revision: thread.revision, cursor });
  }

  private async patch(req: CoreRequest, store: ThreadStore, thread: Thread): Promise<ApiEnvelope> {
    const parsed = BODIES.patchThread.safeParse(bodyOf(req.body));
    if (!parsed.success) return fail('VALIDATION_FAILED', 'a thread patch changes title, pinned, archived or workspaceId');
    const body = parsed.data as { title?: string; pinned?: boolean; archived?: boolean; workspaceId?: string };
    if (req.context.expectedRevision === undefined) return fail('VALIDATION_FAILED', 'expectedRevision is required');
    if (body.workspaceId !== undefined && body.workspaceId !== thread.workspaceId) {
      if (thread.caseId !== null) return fail('VALIDATION_FAILED', 'a thread with a case stays in its workspace');
      if ((await this.deps.workspace(req.context.vaultId, body.workspaceId)) === null) return fail('NOT_FOUND', 'no such workspace');
    }
    const stamp = this.deps.nowIso();
    const written = await store.editThread(
      req.context.vaultId,
      thread.id,
      (t) => ({
        ...t,
        ...(body.title !== undefined ? { title: body.title, titleSource: 'owner' as const } : {}),
        ...(body.pinned !== undefined ? { pinned: body.pinned } : {}),
        ...(body.archived !== undefined ? { archivedAt: body.archived ? (t.archivedAt ?? stamp) : null } : {}),
        ...(body.workspaceId !== undefined ? { workspaceId: body.workspaceId } : {}),
        updatedAt: stamp,
      }),
      { requestId: `thread:patch:${req.context.requestId}`, expectedRevision: req.context.expectedRevision },
    );
    if (!written.ok) return fail(written.error === 'VALIDATION' ? 'VALIDATION_FAILED' : written.error, 'the thread was not changed');
    return ok(written.value, { revision: written.value.revision });
  }

  private async unread(req: CoreRequest, store: ThreadStore): Promise<ApiEnvelope> {
    const counts: Record<string, number> = {};
    for (let offset = 0; ; offset += THREAD_PAGE_SIZE) {
      const page = await store.listThreads(req.context.vaultId, { archived: false, offset, limit: THREAD_PAGE_SIZE });
      for (const t of page.threads) if (t.unreadAppMessages > 0) counts[t.id] = t.unreadAppMessages;
      if (!page.hasMore) break;
    }
    return ok({ counts });
  }

  private async links(req: CoreRequest): Promise<ApiEnvelope> {
    const type = ThreadLinkObjectTypeSchema.safeParse(req.query?.['objectType']);
    const id = RecordIdSchema.safeParse(req.query?.['objectId']);
    if (!type.success || !id.success) return fail('VALIDATION_FAILED', 'objectType and objectId are required');
    const store = await this.deps.store(req.context.vaultId);
    if (store === null) return fail('LOCKED', 'vault unavailable');
    const found = await store.findLinks(req.context.vaultId, type.data, id.data);
    return ok(found, { total: found.length });
  }

  // ---- messages

  private async messages(req: CoreRequest, store: ThreadStore, thread: Thread): Promise<ApiEnvelope> {
    const before = req.query?.['before'];
    const limitRaw = req.query?.['limit'];
    let beforeSeq: number | undefined;
    if (before !== undefined && before !== '') {
      if (!MessageIdSchema.safeParse(before).success) return fail('VALIDATION_FAILED', 'before is a message id');
      const anchor = await store.getMessage(req.context.vaultId, before);
      if (anchor === null || anchor.threadId !== thread.id) return fail('NOT_FOUND', 'no such message in this thread');
      beforeSeq = anchor.seq;
    }
    const limit = limitRaw !== undefined && /^\d{1,3}$/.test(limitRaw) ? Math.min(THREAD_PAGE_SIZE, Math.max(1, Number.parseInt(limitRaw, 10))) : THREAD_PAGE_SIZE;
    const page = await store.listMessages(req.context.vaultId, thread.id, { ...(beforeSeq !== undefined ? { beforeSeq } : {}), limit });
    return ok(page);
  }

  private checkRevision(req: CoreRequest, thread: Thread): ApiEnvelope | null {
    const expected = req.context.expectedRevision;
    // Optional on message writes (D-thread-revision); checked when sent.
    if (expected !== undefined && expected !== thread.revision) return fail('CONFLICT_STALE_REVISION', 'the thread changed; reload it');
    return null;
  }

  private async post(req: CoreRequest, store: ThreadStore, thread: Thread): Promise<ApiEnvelope> {
    const replayed = await store.replay(`thread:post:${req.context.requestId}`);
    if (replayed !== undefined) return ok(replayed, { replayed: true });
    const parsed = BODIES.postMessage.safeParse(bodyOf(req.body));
    if (!parsed.success) {
      return fail('VALIDATION_FAILED', `a message carries text (up to ${OWNER_TEXT_MAX_LENGTH} characters) or up to ${MAX_ATTACHMENTS} imported files`);
    }
    const stale = this.checkRevision(req, thread);
    if (stale !== null) return stale;
    const body = parsed.data as { text?: string; sourceIds?: string[]; previewShown?: true };
    const sourceIds = [...new Set(body.sourceIds ?? [])];
    const attachments: MessagePart[] = [];
    for (const sourceId of sourceIds) {
      const doc = await this.deps.documentForSource(req.context.vaultId, sourceId);
      if (doc === null) return fail('NOT_FOUND', 'an attached file was not imported in this vault');
      attachments.push({ id: this.deps.newId('part'), kind: 'attachment', sourceId, mime: doc.mime });
    }
    if (body.previewShown === true) await store.acceptPreview(req.context.vaultId, thread.id);
    const ownerParts: MessagePart[] = [
      ...attachments,
      ...(body.text !== undefined ? [{ id: this.deps.newId('part'), kind: 'owner_text' as const, text: body.text }] : []),
    ];
    return this.startReply(req, store, thread, ownerParts, { text: body.text ?? '', sourceIds, forced: null }, `thread:post:${req.context.requestId}`);
  }

  /** Store the owner message and the running reply together, then run the reply in the core. */
  private async startReply(
    req: CoreRequest,
    store: ThreadStore,
    thread: Thread,
    ownerParts: MessagePart[],
    input: ReplyInput,
    receiptKey: string,
    ownerReplyTo: string | null = null,
  ): Promise<ApiEnvelope> {
    const stamp = this.deps.nowIso();
    const ownerId = this.deps.newId('msg');
    const replyId = this.deps.newId('msg');
    const owner: Omit<Message, 'seq'> = {
      id: ownerId, threadId: thread.id, role: 'owner', status: 'complete', origin: 'owner', replyTo: ownerReplyTo,
      requestId: req.context.requestId, parts: ownerParts, createdAt: stamp, updatedAt: stamp,
    };
    const reply: Omit<Message, 'seq'> = {
      id: replyId, threadId: thread.id, role: 'app', status: 'running', origin: 'reply', replyTo: ownerId,
      requestId: req.context.requestId, parts: [], createdAt: stamp, updatedAt: stamp,
    };
    const result = { messageId: ownerId, replyId };
    const written = await store.appendMessages([owner, reply], { requestId: receiptKey, result });
    if (!written.ok) return fail(written.error === 'VALIDATION' ? 'VALIDATION_FAILED' : written.error, 'the message could not be saved');
    await store.touchThread(req.context.vaultId, thread.id, (t) => ({ ...t, lastMessageAt: stamp, updatedAt: stamp }));
    for (const message of written.value) {
      await emit(this.deps, store, req.context.vaultId, { threadId: thread.id, messageId: message.id, kind: 'message.created', at: stamp, payload: { message } });
    }
    this.launch(req.context, store, thread, { id: replyId, threadId: thread.id }, input);
    return ok(result);
  }

  private launch(context: RequestContext, store: ThreadStore, thread: Thread, reply: { id: string; threadId: string }, input: ReplyInput, replacePartId?: string): Promise<void> {
    const control: Running = { stopped: false, done: Promise.resolve() };
    const done = (async () => {
      try {
        await runReply({
          deps: this.deps, store, context, thread, reply, input,
          isStopped: () => control.stopped,
          ...(replacePartId !== undefined ? { replacePartId } : {}),
        });
      } finally {
        this.running.delete(reply.id);
      }
    })();
    control.done = done;
    this.running.set(reply.id, control);
    return done;
  }

  private async stop(req: CoreRequest, store: ThreadStore, thread: Thread, messageId: string): Promise<ApiEnvelope> {
    if (!BODIES.stop.safeParse(bodyOf(req.body)).success) return fail('VALIDATION_FAILED', 'stop takes an empty body');
    const message = await store.getMessage(req.context.vaultId, messageId);
    if (message === null || message.threadId !== thread.id) return fail('NOT_FOUND', 'no such message in this thread');
    if (message.role !== 'app') return fail('VALIDATION_FAILED', 'only a reply can be stopped');
    if (message.status !== 'running' && message.status !== 'pending') return ok(message);
    const control = this.running.get(messageId);
    if (control !== undefined) control.stopped = true;
    const stamp = this.deps.nowIso();
    const written = await store.updateMessage(req.context.vaultId, messageId, (m) => ({
      ...m,
      status: 'stopped',
      // Steps that never started say so; running ones keep their state until they land.
      parts: m.parts.map((p) => (p.kind === 'step' && p.state === 'waiting' ? { ...p, state: 'not_started' as const } : p)),
      updatedAt: stamp,
    }));
    if (!written.ok) return fail('INTERNAL', 'the reply could not be stopped');
    await emit(this.deps, store, req.context.vaultId, { threadId: thread.id, messageId, kind: 'message.status', at: stamp, payload: { status: 'stopped' } });
    return ok(written.value);
  }

  private async retry(req: CoreRequest, store: ThreadStore, thread: Thread, messageId: string, partId: string): Promise<ApiEnvelope> {
    if (!BODIES.retry.safeParse(bodyOf(req.body)).success) return fail('VALIDATION_FAILED', 'retry takes an empty body');
    const replayed = await store.replay(`thread:retry:${req.context.requestId}`);
    if (replayed !== undefined) return ok(replayed, { replayed: true });
    const message = await store.getMessage(req.context.vaultId, messageId);
    if (message === null || message.threadId !== thread.id) return fail('NOT_FOUND', 'no such message in this thread');
    const part = message.parts.find((p) => p.id === partId);
    if (part === undefined) return fail('NOT_FOUND', 'no such part');
    if (part.kind !== 'error' || !part.retryable) return fail('VALIDATION_FAILED', 'only a retryable error part can be tried again');
    if (this.running.has(messageId)) return fail('CONFLICT_STALE_REVISION', 'this reply is still running');
    const record = await store.getRetry(req.context.vaultId, partId);
    const data = record?.data as RetryData | undefined;
    if (data === undefined || typeof data.intent !== 'string') return fail('NOT_FOUND', 'nothing to try again for this part');
    await store.dropRetry(partId);
    const intent = data.intent as ThreadIntent;
    await this.launch(req.context, store, thread, { id: messageId, threadId: thread.id }, { text: data.text, sourceIds: data.sourceIds, forced: { intent } }, partId);
    const after = await store.getMessage(req.context.vaultId, messageId);
    const replaced = after?.parts.find((p) => p.id === partId);
    if (replaced === undefined) return fail('INTERNAL', 'the part was not written again');
    await store.remember(`thread:retry:${req.context.requestId}`, { part: replaced });
    return ok({ part: replaced });
  }

  private async choose(req: CoreRequest, store: ThreadStore, thread: Thread): Promise<ApiEnvelope> {
    const replayed = await store.replay(`thread:choice:${req.context.requestId}`);
    if (replayed !== undefined) return ok(replayed, { replayed: true });
    const parsed = BODIES.choice.safeParse(bodyOf(req.body));
    if (!parsed.success) return fail('VALIDATION_FAILED', `messageId and an index from 0 to ${MAX_CHOICES - 1} are required`);
    const stale = this.checkRevision(req, thread);
    if (stale !== null) return stale;
    const { messageId, index } = parsed.data as { messageId: string; index: number };
    const message = await store.getMessage(req.context.vaultId, messageId);
    if (message === null || message.threadId !== thread.id) return fail('NOT_FOUND', 'no such message in this thread');
    const choices = message.parts.find((p) => p.kind === 'choices');
    const option = choices?.kind === 'choices' ? choices.options[index] : undefined;
    if (option === undefined) return fail('NOT_FOUND', 'no such choice');
    // The choice reads the message it answered: the owner's earlier words are the input.
    const asked = message.replyTo !== null ? await store.getMessage(req.context.vaultId, message.replyTo) : null;
    const text = asked?.parts.find((p) => p.kind === 'owner_text')?.text ?? '';
    const sourceIds = (asked?.parts ?? []).flatMap((p) => (p.kind === 'attachment' ? [p.sourceId] : []));
    const label = isCopyKey(option.label) ? renderCopy(option.label) : renderCopy('choose_one');
    const intent: ChoiceIntent = option.intent;
    return this.startReply(
      req,
      store,
      thread,
      [{ id: this.deps.newId('part'), kind: 'owner_text', text: label }],
      { text, sourceIds, forced: { intent } },
      `thread:choice:${req.context.requestId}`,
      // The chip's message stands for the owner's earlier words: it points at them, so a form card
      // in the reply fills in from what the owner wrote, not from the chip label.
      asked?.role === 'owner' ? asked.id : null,
    );
  }

  // ---- events

  private async poll(req: CoreRequest, store: ThreadStore, thread: Thread): Promise<ApiEnvelope> {
    const raw = req.query?.['cursor'];
    const cursor = raw !== undefined && raw !== '' ? raw : null;
    const frames: ThreadStreamFrame[] = [];
    const since = await store.eventsSince(req.context.vaultId, thread.id, cursor, BACKLOG_BATCH);
    if (since.reset) {
      frames.push({ type: 'reset', reason: 'cursor_expired', cursor: since.latest });
      return ok({ frames, cursor: since.latest });
    }
    for (const event of since.events) frames.push({ type: 'event', event });
    const last = since.events.at(-1)?.cursor ?? cursor ?? since.latest;
    return ok({ frames, cursor: last });
  }

  /**
   * Open a stream on a thread from `cursor` (null: from now). Frames already stored after the
   * cursor are delivered first, then live ones; a frame is never delivered twice. Heartbeats
   * carry the last delivered cursor.
   */
  async subscribe(
    context: Pick<RequestContext, 'vaultId' | 'actorId' | 'workspaceId'>,
    threadId: string,
    cursor: string | null,
    onFrame: (frame: ThreadStreamFrame) => void,
  ): Promise<{ ok: true; handle: StreamHandle } | { ok: false; error: StreamError }> {
    if (!ThreadIdSchema.safeParse(threadId).success) return { ok: false, error: 'NOT_FOUND' };
    const store = await this.deps.store(context.vaultId);
    if (store === null) return { ok: false, error: 'LOCKED' };
    const thread = await store.getThread(context.vaultId, threadId);
    if (thread === null) return { ok: false, error: 'NOT_FOUND' };
    if (context.workspaceId !== undefined && context.workspaceId !== thread.workspaceId) return { ok: false, error: 'SCOPE_DENIED' };

    let last = -1;
    let live = false;
    let closed = false;
    const buffer: ThreadStreamFrame[] = [];
    const deliver = (frame: ThreadStreamFrame): void => {
      if (closed) return;
      if (frame.type === 'event') {
        const at = Number.parseInt(frame.event.cursor, 10);
        if (at <= last) return;
        last = at;
      }
      onFrame(frame);
    };
    const unsubscribe = this.deps.bus.subscribe(context.vaultId, threadId, (frame) => {
      if (live) deliver(frame);
      else buffer.push(frame);
    });
    let from = cursor;
    for (;;) {
      const since = await store.eventsSince(context.vaultId, threadId, from, BACKLOG_BATCH);
      if (since.reset) {
        last = Number.parseInt(since.latest, 10);
        onFrame({ type: 'reset', reason: 'cursor_expired', cursor: since.latest });
        break;
      }
      if (from === null) {
        last = Number.parseInt(since.latest, 10);
        break;
      }
      for (const event of since.events) deliver({ type: 'event', event });
      if (since.events.length < BACKLOG_BATCH) {
        if (last < 0) last = Number.parseInt(from, 10);
        break;
      }
      from = since.events.at(-1)?.cursor ?? from;
    }
    live = true;
    for (const frame of buffer.splice(0)) deliver(frame);
    const timer = setInterval(() => deliver({ type: 'heartbeat', cursor: String(Math.max(last, 0)) }), THREAD_HEARTBEAT_MS);
    (timer as { unref?: () => void }).unref?.();
    return {
      ok: true,
      handle: {
        close: () => {
          closed = true;
          clearInterval(timer);
          unsubscribe();
        },
      },
    };
  }

  // ---- scheduler

  /**
   * Post an app message written by the scheduler (a watch crossing its target) into the case's
   * thread, creating the thread when the case has none. Marks it unread.
   */
  async postScheduled(
    context: RequestContext,
    caseId: string,
    parts: readonly PartInput[],
    link: { objectType: 'watch' | 'decision'; objectId: string },
    requestKey: string,
  ): Promise<string | null> {
    const store = await this.deps.store(context.vaultId);
    if (store === null) return null;
    if ((await store.replay(requestKey)) !== undefined) return null;
    let thread = await store.threadForCase(context.vaultId, caseId);
    if (thread === null) {
      const theCase = await this.deps.caseById(context.vaultId, caseId);
      if (theCase === null) return null;
      const stamp = this.deps.nowIso();
      const created = await store.createThread(
        ThreadSchema.parse({
          id: this.deps.newId('thr'), vaultId: context.vaultId, workspaceId: theCase.workspaceId, caseId,
          title: caseTitle(theCase.objective), titleSource: 'code', pinned: false, archivedAt: null,
          lastMessageAt: null, unreadAppMessages: 0, revision: 1, createdAt: stamp, updatedAt: stamp,
        }),
        `thread:case:${caseId}`,
      );
      if (!created.ok) return null;
      thread = created.value;
    }
    const stamp = this.deps.nowIso();
    const messageId = this.deps.newId('msg');
    const written = await store.appendMessages(
      [{
        id: messageId, threadId: thread.id, role: 'app', status: 'complete', origin: 'scheduler', replyTo: null,
        requestId: requestKey, parts: parts.map((p) => ({ ...p, id: this.deps.newId('part') }) as MessagePart),
        createdAt: stamp, updatedAt: stamp,
      }],
      { requestId: requestKey, result: { messageId } },
    );
    if (!written.ok) return null;
    await store.touchThread(context.vaultId, thread.id, (t) => ({ ...t, lastMessageAt: stamp, unreadAppMessages: t.unreadAppMessages + 1, updatedAt: stamp }));
    await store.addLink({ threadId: thread.id, messageId, objectType: link.objectType, objectId: link.objectId, createdAt: stamp }, context.vaultId);
    const message = written.value[0] as Message;
    await emit(this.deps, store, context.vaultId, { threadId: thread.id, messageId, kind: 'message.created', at: stamp, payload: { message } });
    return messageId;
  }
}
