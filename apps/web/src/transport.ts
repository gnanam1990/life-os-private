import { splitSseBlocks } from './chat/data/sse-frames.js';

// Transport port: how the shell reaches the app core. The browser shell uses
// HttpTransport; the desktop and mobile shells add their own in M14/M20.

/** Options for one write. A repeated request id replays the first result (TDD 6). */
export interface WriteOptions {
  requestId?: string | undefined;
}

export type StreamErrorCode = 'LOCKED' | 'SCOPE_DENIED' | 'NOT_FOUND' | 'SOURCE_UNAVAILABLE';

export interface Transport {
  get(path: string): Promise<{ ok: true; value: unknown } | { ok: false; error: string }>;
  post(path: string, body: unknown, options?: WriteOptions): Promise<{ ok: true; value: unknown } | { ok: false; error: string }>;
  patch(path: string, body: unknown, options?: WriteOptions): Promise<{ ok: true; value: unknown } | { ok: false; error: string }>;
  put(path: string, body: string): Promise<{ ok: true; value: unknown } | { ok: false; error: string }>;
  /** Optional: hosts that cannot delete leave it out and the screen says so. */
  delete?(path: string): Promise<{ ok: true; value: unknown } | { ok: false; error: string }>;
  /**
   * Optional (contracts `Transport.subscribe`): opens a stream on an events path from `cursor`
   * and returns the unsubscribe function. A host without it is polled with `?cursor=`.
   * `onError` fires when the stream cannot start or ends abnormally; the caller resumes from
   * its last applied cursor.
   */
  subscribe?(path: string, cursor: string | null, onEvent: (e: unknown) => void, onError?: (code: StreamErrorCode) => void): () => void;
}

/** `CODE: message` from a refused envelope, so screens can name the reason. */
function envelopeError(json: unknown): string | null {
  if (typeof json !== 'object' || json === null) return null;
  const error = (json as { error?: { code?: unknown; message?: unknown } | null }).error;
  if (error === null || error === undefined || typeof error.code !== 'string') return null;
  return `${error.code}: ${typeof error.message === 'string' ? error.message : 'request refused'}`;
}

export class HttpTransport implements Transport {
  private readonly baseUrl: string;
  private readonly sessionToken: string | undefined;
  private readonly vaultId: string;
  private readonly actorId: string;

  constructor(baseUrl: string, sessionToken?: string, vaultId = '', actorId = 'owner') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.sessionToken = sessionToken;
    this.vaultId = vaultId;
    this.actorId = actorId;
  }

  private headers(write: boolean, requestId?: string): Record<string, string> {
    const h: Record<string, string> = {
      'content-type': 'application/json',
      'x-vault-id': this.vaultId,
      'x-actor-id': this.actorId,
    };
    if (this.sessionToken !== undefined) h['authorization'] = `Bearer ${this.sessionToken}`;
    if (write) h['x-request-id'] = requestId ?? crypto.randomUUID();
    return h;
  }

  private async send(method: string, path: string, body?: unknown, options?: WriteOptions) {
    try {
      const init: RequestInit = { method, headers: this.headers(method !== 'GET', options?.requestId) };
      if (body !== undefined) init.body = typeof body === 'string' ? body : JSON.stringify(body);
      const res = await fetch(`${this.baseUrl}${path}`, init);
      const json = (await res.json().catch(() => null)) as unknown;
      if (!res.ok) return { ok: false as const, error: envelopeError(json) ?? `HTTP ${res.status}` };
      return { ok: true as const, value: json };
    } catch {
      return { ok: false as const, error: 'network' };
    }
  }

  async get(path: string) {
    return this.send('GET', path);
  }

  async post(path: string, body: unknown, options?: WriteOptions) {
    return this.send('POST', path, body, options);
  }

  async patch(path: string, body: unknown, options?: WriteOptions) {
    return this.send('PATCH', path, body, options);
  }

  async put(path: string, body: string) {
    return this.send('PUT', path, body);
  }

  async delete(path: string) {
    return this.send('DELETE', path);
  }

  /**
   * Server-Sent Events over fetch (EventSource cannot send the session header). A reply that is
   * not an event stream (an older service, a refusal) ends the subscription through `onError`,
   * so the caller polls instead. Frames are parsed whole; nothing is logged.
   */
  subscribe(path: string, cursor: string | null, onEvent: (e: unknown) => void, onError?: (code: StreamErrorCode) => void): () => void {
    const abort = new AbortController();
    const url = `${this.baseUrl}${path}${cursor === null ? '' : `${path.includes('?') ? '&' : '?'}cursor=${encodeURIComponent(cursor)}`}`;
    const fail = (code: StreamErrorCode): void => {
      if (!abort.signal.aborted) onError?.(code);
    };
    void (async () => {
      try {
        const res = await fetch(url, { method: 'GET', headers: { ...this.headers(false), accept: 'text/event-stream' }, signal: abort.signal });
        if (res.status === 423) return fail('LOCKED');
        if (res.status === 403) return fail('SCOPE_DENIED');
        if (res.status === 404) return fail('NOT_FOUND');
        const type = res.headers.get('content-type') ?? '';
        if (!res.ok || !type.includes('text/event-stream') || res.body === null) return fail('SOURCE_UNAVAILABLE');
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const { blocks, rest } = splitSseBlocks(buffer);
          buffer = rest;
          for (const block of blocks) {
            let frame: unknown;
            try {
              frame = JSON.parse(block.data) as unknown;
            } catch {
              continue; // a malformed frame is dropped; the next heartbeat or reload recovers
            }
            onEvent(frame);
          }
        }
        fail('SOURCE_UNAVAILABLE');
      } catch {
        fail('SOURCE_UNAVAILABLE');
      }
    })();
    return () => abort.abort();
  }

  /** Confirm the listener is the Life OS service before a key is ever sent. */
  async verifyService(): Promise<boolean> {
    const res = await this.get('/v1/health');
    if (!res.ok) return false;
    const body = res.value as { ok?: unknown } | null;
    return body !== null && body.ok === true;
  }
}
