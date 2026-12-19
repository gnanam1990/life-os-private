import type { ThreadStreamFrame } from '@lifeos/contracts';
import { createSseParser, frameCursor } from './sse.js';

// Transport.subscribe for the HTTP host (browser and any fetch runtime). EventSource cannot send
// the session token and vault headers, so the stream is read with fetch. On a dropped
// connection it reconnects from the last applied cursor; frames at or before that cursor are
// dropped, so a reconnect never applies an event twice.

export type StreamErrorCode = 'LOCKED' | 'SCOPE_DENIED' | 'NOT_FOUND' | 'SOURCE_UNAVAILABLE';

export interface HttpSubscribeOptions {
  baseUrl: string;
  path: string;
  cursor: string | null;
  headers: Record<string, string>;
  onFrame: (frame: ThreadStreamFrame) => void;
  onError?: (code: StreamErrorCode) => void;
  fetchImpl?: typeof fetch;
  // Wait before reconnecting after a dropped stream.
  retryMs?: number;
}

const ERROR_CODES: readonly StreamErrorCode[] = ['LOCKED', 'SCOPE_DENIED', 'NOT_FOUND', 'SOURCE_UNAVAILABLE'];
const DEFAULT_RETRY_MS = 1000;

function isNewer(cursor: string, last: string | null): boolean {
  if (last === null) return true;
  if (/^\d+$/.test(cursor) && /^\d+$/.test(last)) return Number(cursor) > Number(last);
  return cursor !== last;
}

async function errorCodeOf(res: Response): Promise<StreamErrorCode | null> {
  try {
    const body = (await res.json()) as { error?: { code?: unknown } };
    const code = body.error?.code;
    return ERROR_CODES.find((c) => c === code) ?? null;
  } catch {
    return null;
  }
}

/** Open the stream; returns the function that closes it. */
export function subscribeHttp(options: HttpSubscribeOptions): () => void {
  const fetchImpl = options.fetchImpl ?? fetch;
  let last = options.cursor;
  let closed = false;
  let controller: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const apply = (frame: ThreadStreamFrame): void => {
    if (frame.type === 'event') {
      if (!isNewer(frame.event.cursor, last)) return;
      last = frame.event.cursor;
    } else if (frame.type === 'reset') {
      last = frame.cursor;
    }
    options.onFrame(frame);
  };

  const connect = async (): Promise<void> => {
    if (closed) return;
    controller = new AbortController();
    const url = new URL(`${options.baseUrl.replace(/\/$/, '')}${options.path}`);
    if (last !== null) url.searchParams.set('cursor', last);
    try {
      const res = await fetchImpl(url.toString(), {
        method: 'GET',
        headers: { ...options.headers, accept: 'text/event-stream' },
        signal: controller.signal,
      });
      if (!res.ok || res.body === null) {
        const code = await errorCodeOf(res);
        if (code !== null && code !== 'SOURCE_UNAVAILABLE') {
          // The thread is gone, locked or out of scope: retrying cannot help.
          closed = true;
          options.onError?.(code);
          return;
        }
        throw new Error(`stream refused with ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      const parser = createSseParser();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        for (const frame of parser.push(decoder.decode(value, { stream: true }))) apply(frame);
      }
    } catch {
      if (closed) return;
    }
    if (closed) return;
    options.onError?.('SOURCE_UNAVAILABLE');
    timer = setTimeout(() => void connect(), options.retryMs ?? DEFAULT_RETRY_MS);
  };

  void connect();
  return () => {
    closed = true;
    if (timer !== null) clearTimeout(timer);
    controller?.abort();
  };
}

export { frameCursor };
