import type { Message, MessagePart, Thread, ThreadLink, ThreadStreamFrame } from '@lifeos/contracts';
import { apiGet, apiPatch, apiPost, withRevision, type ApiResult } from '../../api.js';
import type { Transport } from '../../transport.js';

// Typed calls for every /v1/threads route (contracts ROUTES, CHAT-UI section 3.2), over the
// same Transport every screen uses. Writes to an existing thread carry its revision; sends carry
// a request id the caller keeps, so "Try again" replays instead of writing twice.

export interface ThreadPage {
  thread: Thread;
  messages: Message[];
  hasMore: boolean;
}

export interface EventsPage {
  frames: ThreadStreamFrame[];
  cursor: string;
}

export interface SendResult {
  messageId: string;
  replyId: string;
}

export interface ThreadPatch {
  title?: string;
  pinned?: boolean;
  archived?: boolean;
  workspaceId?: string;
}

const isObject = (d: unknown): d is Record<string, unknown> => typeof d === 'object' && d !== null;
const hasArray = (key: string) => (d: unknown) => isObject(d) && Array.isArray(d[key]);

function query(params: Record<string, string | null | undefined>): string {
  const parts = Object.entries(params).flatMap(([k, v]) => (v === null || v === undefined || v === '' ? [] : [`${k}=${encodeURIComponent(v)}`]));
  return parts.length === 0 ? '' : `?${parts.join('&')}`;
}

export function threadClient(transport: Transport) {
  return {
    list(opts: { workspace?: string; archived?: boolean; cursor?: string | null } = {}): Promise<ApiResult<{ threads: Thread[]; cursor: string | null }>> {
      const q = query({ workspace: opts.workspace, archived: opts.archived === undefined ? undefined : String(opts.archived), cursor: opts.cursor ?? undefined });
      return apiGet(transport, `/v1/threads${q}`, hasArray('threads'));
    },
    create(workspaceId: string, requestId: string): Promise<ApiResult<Thread>> {
      return apiPost(transport, '/v1/threads', { workspaceId }, { requestId });
    },
    unread(): Promise<ApiResult<{ counts: Record<string, number> }>> {
      return apiGet(transport, '/v1/threads/unread', (d) => isObject(d) && isObject(d['counts']));
    },
    get(id: string): Promise<ApiResult<ThreadPage>> {
      return apiGet(transport, `/v1/threads/${id}`, (d) => isObject(d) && isObject(d['thread']) && Array.isArray(d['messages']));
    },
    patch(thread: Pick<Thread, 'id' | 'revision'>, body: ThreadPatch): Promise<ApiResult<Thread>> {
      return apiPatch(transport, withRevision(`/v1/threads/${thread.id}`, thread.revision), body);
    },
    messagesBefore(id: string, before: string): Promise<ApiResult<{ messages: Message[]; hasMore: boolean }>> {
      return apiGet(transport, `/v1/threads/${id}/messages${query({ before })}`, hasArray('messages'));
    },
    send(thread: Pick<Thread, 'id' | 'revision'>, body: { text?: string; sourceIds?: string[]; previewShown?: true }, requestId: string): Promise<ApiResult<SendResult>> {
      return apiPost(transport, withRevision(`/v1/threads/${thread.id}/messages`, thread.revision), body, { requestId });
    },
    events(id: string, cursor: string | null): Promise<ApiResult<EventsPage>> {
      return apiGet(transport, `/v1/threads/${id}/events${query({ cursor })}`, hasArray('frames'));
    },
    stop(threadId: string, messageId: string): Promise<ApiResult<Message>> {
      return apiPost(transport, `/v1/threads/${threadId}/messages/${messageId}/stop`, {});
    },
    retry(threadId: string, messageId: string, partId: string, requestId: string): Promise<ApiResult<{ part: MessagePart }>> {
      return apiPost(transport, `/v1/threads/${threadId}/messages/${messageId}/parts/${partId}/retry`, {}, { requestId });
    },
    choose(threadId: string, messageId: string, index: number, requestId: string): Promise<ApiResult<SendResult>> {
      return apiPost(transport, `/v1/threads/${threadId}/choices`, { messageId, index }, { requestId });
    },
    links(objectType: ThreadLink['objectType'], objectId: string): Promise<ApiResult<ThreadLink[]>> {
      return apiGet(transport, `/v1/thread-links${query({ objectType, objectId })}`, Array.isArray);
    },
    /** An invoice photo or PDF goes through the existing import route; its source id rides on the message. */
    importFile(file: { mime: string; contentBase64: string }, requestId: string): Promise<ApiResult<unknown>> {
      return apiPost(transport, '/v1/imports', { mime: file.mime, contentBase64: file.contentBase64 }, { requestId });
    },
  };
}

export type ThreadClient = ReturnType<typeof threadClient>;

/** The source id an import answered with, wherever the service put it. */
export function sourceIdFrom(data: unknown): string | null {
  if (!isObject(data)) return null;
  for (const key of ['sourceId', 'id', 'documentId']) {
    const v = data[key];
    if (typeof v === 'string' && /^src_[0-9A-HJKMNP-TV-Z]{26}$/.test(v)) return v;
  }
  for (const nested of ['source', 'document', 'reading']) {
    const found = sourceIdFrom(data[nested]);
    if (found !== null) return found;
  }
  return null;
}

/** Thread ids always start with `thr_` (contracts ThreadIdSchema). */
export const THREAD_ID = /^thr_[0-9A-HJKMNP-TV-Z]{26}$/;
