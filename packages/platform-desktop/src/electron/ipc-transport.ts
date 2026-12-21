import { ThreadStreamFrameSchema, type Result, type ThreadStreamFrame } from '@lifeos/contracts';

// The page talks to the main process over the context bridge. No network
// port is opened: the transport is an ipc invoke of `METHOD /path`.

export interface IpcBridge {
  invoke(method: string, params: unknown): Promise<Result<unknown, 'MAIN_PROCESS_ERROR'>>;
  // Present in the desktop preload: opens a thread event stream on the IPC event channel.
  subscribe?(
    streamId: string,
    path: string,
    cursor: string | null,
    vaultId: string,
    onFrame: (frame: unknown) => void,
  ): Promise<{ ok: boolean; error?: string; unsubscribe: () => void }>;
}

type StreamErrorCode = 'LOCKED' | 'SCOPE_DENIED' | 'NOT_FOUND' | 'SOURCE_UNAVAILABLE';
const STREAM_ERRORS: readonly StreamErrorCode[] = ['LOCKED', 'SCOPE_DENIED', 'NOT_FOUND', 'SOURCE_UNAVAILABLE'];
let streamCounter = 0;

/** Options for one write. A repeated request id replays the first result instead of running again. */
export interface WriteOptions {
  requestId?: string | undefined;
}

export interface TransportResult {
  ok: boolean;
  status?: number;
  value?: unknown;
  error?: string;
}

/** The status the HTTP service gives a refused envelope (apps/service/src/server.ts). */
const REFUSED_STATUS = 422;

/** `CODE: message` from a refused envelope, the same text HttpTransport reports; null when it is not refused. */
function refusedEnvelope(value: unknown): string | null {
  if (typeof value !== 'object' || value === null) return null;
  const env = value as { success?: unknown; error?: { code?: unknown; message?: unknown } | null };
  if (env.success !== false) return null;
  const code = typeof env.error?.code === 'string' ? env.error.code : 'INTERNAL';
  const message = typeof env.error?.message === 'string' && env.error.message !== '' ? env.error.message : 'request refused';
  return `${code}: ${message}`;
}

export class IpcTransport {
  constructor(
    private readonly bridge: IpcBridge,
    private readonly vaultId = '',
  ) {}

  async request(method: string, path: string, body?: unknown, options?: WriteOptions): Promise<TransportResult> {
    // vaultId and requestId ride beside the body; the main process moves them into the request context.
    const requestId = options?.requestId !== undefined ? { requestId: options.requestId } : {};
    const payload =
      body !== undefined && typeof body === 'object'
        ? { ...(body as Record<string, unknown>), vaultId: this.vaultId, ...requestId }
        : { vaultId: this.vaultId, ...requestId };
    const result = await this.bridge.invoke(`${method} ${path}`, payload);
    if (!result.ok) return { ok: false, error: result.error };
    // A refused envelope is a failure, as it is over HTTP (the service answers it with 422 and the
    // page reads "CODE: message"); otherwise screens would only ever show their generic text.
    const refusal = refusedEnvelope(result.value);
    if (refusal !== null) return { ok: false, status: REFUSED_STATUS, error: refusal };
    return { ok: true, status: 200, value: result.value };
  }

  // Matches the web shell's Transport port so the same views run unchanged.
  async get(path: string): Promise<{ ok: true; value: unknown } | { ok: false; error: string }> {
    const result = await this.request('GET', path);
    if (!result.ok) return { ok: false, error: result.error ?? 'MAIN_PROCESS_ERROR' };
    return { ok: true, value: result.value };
  }

  async put(path: string, body: string): Promise<{ ok: true; value: unknown } | { ok: false; error: string }> {
    const result = await this.request('PUT', path, JSON.parse(body));
    if (!result.ok) return { ok: false, error: result.error ?? 'MAIN_PROCESS_ERROR' };
    return { ok: true, value: result.value };
  }

  async post(path: string, body: unknown, options?: WriteOptions): Promise<{ ok: true; value: unknown } | { ok: false; error: string }> {
    const result = await this.request('POST', path, body, options);
    if (!result.ok) return { ok: false, error: result.error ?? 'MAIN_PROCESS_ERROR' };
    return { ok: true, value: result.value };
  }

  async patch(path: string, body: unknown, options?: WriteOptions): Promise<{ ok: true; value: unknown } | { ok: false; error: string }> {
    const result = await this.request('PATCH', path, body, options);
    if (!result.ok) return { ok: false, error: result.error ?? 'MAIN_PROCESS_ERROR' };
    return { ok: true, value: result.value };
  }
  /**
   * Transport.subscribe on desktop: frames for `/v1/threads/{id}/events` arrive over the IPC event
   * channel. Frames are checked against the contract before they reach the page. Returns the
   * function that closes the stream.
   */
  subscribe(
    path: string,
    cursor: string | null,
    onEvent: (frame: ThreadStreamFrame) => void,
    onError?: (code: StreamErrorCode) => void,
  ): () => void {
    const bridge = this.bridge;
    if (bridge.subscribe === undefined) {
      onError?.('SOURCE_UNAVAILABLE');
      return () => {};
    }
    streamCounter += 1;
    const streamId = `s${Date.now().toString(36)}-${streamCounter}`;
    let closed = false;
    let unsubscribe: (() => void) | null = null;
    void bridge
      .subscribe(streamId, path, cursor, this.vaultId, (raw) => {
        const parsed = ThreadStreamFrameSchema.safeParse(raw);
        if (!closed && parsed.success) onEvent(parsed.data);
      })
      .then((result) => {
        unsubscribe = result.unsubscribe;
        if (closed) result.unsubscribe();
        else if (!result.ok) onError?.(STREAM_ERRORS.find((c) => c === result.error) ?? 'SOURCE_UNAVAILABLE');
      })
      .catch(() => onError?.('SOURCE_UNAVAILABLE'));
    return () => {
      closed = true;
      unsubscribe?.();
    };
  }

  async delete(path: string): Promise<{ ok: true; value: unknown } | { ok: false; error: string }> {
    const result = await this.request('DELETE', path);
    if (!result.ok) return { ok: false, error: result.error ?? 'MAIN_PROCESS_ERROR' };
    return { ok: true, value: result.value };
  }
}
