import type { StreamErrorCode } from '@lifeos/app-core/sse';

// The stream reader checks every frame against the contracts schema, which brings zod. It loads
// with the first subscription, not with the first paint (tools/check-bundle.mjs holds the budget).
let streamModule: Promise<typeof import('@lifeos/app-core/sse')> | null = null;
const loadStream = () => (streamModule ??= import('@lifeos/app-core/sse'));

// Transport port: how the shell reaches the app core. The browser shell uses
// HttpTransport; the desktop and mobile shells add their own in M14/M20.

/** Options for one write. A repeated request id replays the first result (TDD 6). */
export interface WriteOptions {
  requestId?: string | undefined;
}

export type { StreamErrorCode };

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
   * Server-Sent Events through `subscribeHttp` from app-core (fetch, because EventSource cannot
   * send the session header). It reconnects from its last applied cursor on a dropped stream and
   * ends on LOCKED, SCOPE_DENIED or NOT_FOUND. Nothing is logged.
   */
  subscribe(path: string, cursor: string | null, onEvent: (e: unknown) => void, onError?: (code: StreamErrorCode) => void): () => void {
    const { 'content-type': _json, ...headers } = this.headers(false);
    let stop: (() => void) | null = null;
    let closed = false;
    loadStream().then(
      ({ subscribeHttp }) => {
        if (closed) return;
        stop = subscribeHttp({ baseUrl: this.baseUrl, path, cursor, headers, onFrame: onEvent, ...(onError === undefined ? {} : { onError }) });
      },
      // The reader could not load (offline after an update): say so, as for a dropped stream.
      () => {
        if (!closed) onError?.('SOURCE_UNAVAILABLE');
      },
    );
    return () => {
      closed = true;
      stop?.();
    };
  }

  /** Confirm the listener is the Life OS service before a key is ever sent. */
  async verifyService(): Promise<boolean> {
    const res = await this.get('/v1/health');
    if (!res.ok) return false;
    const body = res.value as { ok?: unknown } | null;
    return body !== null && body.ok === true;
  }
}
