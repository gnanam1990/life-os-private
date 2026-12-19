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

export interface TransportResult {
  ok: boolean;
  status?: number;
  value?: unknown;
  error?: string;
}

export class IpcTransport {
  constructor(
    private readonly bridge: IpcBridge,
    private readonly vaultId = '',
  ) {}

  async request(method: string, path: string, body?: unknown): Promise<TransportResult> {
    const payload =
      body !== undefined && typeof body === 'object'
        ? { ...(body as Record<string, unknown>), vaultId: this.vaultId }
        : { vaultId: this.vaultId };
    const result = await this.bridge.invoke(`${method} ${path}`, payload);
    if (!result.ok) return { ok: false, error: result.error };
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

  async post(path: string, body: unknown): Promise<{ ok: true; value: unknown } | { ok: false; error: string }> {
    const result = await this.request('POST', path, body);
    if (!result.ok) return { ok: false, error: result.error ?? 'MAIN_PROCESS_ERROR' };
    return { ok: true, value: result.value };
  }

  async patch(path: string, body: unknown): Promise<{ ok: true; value: unknown } | { ok: false; error: string }> {
    const result = await this.request('PATCH', path, body);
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
