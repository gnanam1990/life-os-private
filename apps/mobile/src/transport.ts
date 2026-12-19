import type { CoreRequest, LifeOs } from '@lifeos/app-core';
import type { ThreadStreamFrame } from '@lifeos/contracts';

export type TransportResult = { ok: true; value: unknown } | { ok: false; error: string };

function errorText(envelope: { error?: unknown }): string {
  const error = envelope.error as { code?: unknown; message?: unknown } | null | undefined;
  const code = typeof error?.code === 'string' ? error.code : 'INTERNAL';
  const message = typeof error?.message === 'string' ? error.message : 'request failed';
  return `${code}: ${message}`;
}

// In-process transport: the web shell makes the same method/path calls as it
// does on desktop, but they become direct function calls into createLifeOs.
export class InProcessTransport {
  constructor(
    private readonly core: LifeOs,
    private readonly vaultId: string,
    private readonly actorId = 'owner',
  ) {}

  async request(method: string, path: string, body?: unknown): Promise<TransportResult> {
    if (!/^(GET|POST|PUT|PATCH|DELETE)$/.test(method) || !path.startsWith('/v1/')) {
      return { ok: false, error: 'VALIDATION_FAILED: unsupported local request' };
    }
    const req: CoreRequest = {
      method,
      path,
      ...(body !== undefined ? { body } : {}),
      query: {},
      context: {
        actorId: this.actorId,
        vaultId: this.vaultId,
        requestId: crypto.randomUUID(),
      },
    };
    const envelope = await this.core.handle(req);
    if (!envelope.success) return { ok: false, error: errorText(envelope) };
    return { ok: true, value: envelope };
  }

  async get(path: string): Promise<TransportResult> {
    return this.request('GET', path);
  }

  async post(path: string, body: unknown): Promise<TransportResult> {
    return this.request('POST', path, body);
  }

  async patch(path: string, body: unknown): Promise<TransportResult> {
    return this.request('PATCH', path, body);
  }

  async put(path: string, body: string): Promise<TransportResult> {
    try {
      return await this.request('PUT', path, JSON.parse(body));
    } catch {
      return { ok: false, error: 'VALIDATION_FAILED: request body is not JSON' };
    }
  }

  /**
   * Transport.subscribe in process: thread frames arrive as direct callbacks from the core.
   * Returns the function that closes the stream.
   */
  subscribe(
    path: string,
    cursor: string | null,
    onEvent: (frame: ThreadStreamFrame) => void,
    onError?: (code: 'LOCKED' | 'SCOPE_DENIED' | 'NOT_FOUND' | 'SOURCE_UNAVAILABLE') => void,
  ): () => void {
    const match = /^\/v1\/threads\/(thr_[0-9A-HJKMNP-TV-Z]{26})\/events$/.exec(path);
    if (match === null) {
      onError?.('NOT_FOUND');
      return () => {};
    }
    let closed = false;
    let handle: { close(): void } | null = null;
    void this.core
      .subscribe({ vaultId: this.vaultId, actorId: this.actorId }, match[1] as string, cursor, (frame) => {
        if (!closed) onEvent(frame);
      })
      .then((opened) => {
        if (!opened.ok) {
          onError?.(opened.error);
          return;
        }
        handle = opened.handle;
        if (closed) opened.handle.close();
      })
      .catch(() => onError?.('SOURCE_UNAVAILABLE'));
    return () => {
      closed = true;
      handle?.close();
    };
  }

  async verifyService(): Promise<boolean> {
    // In-process composition is the service boundary; there is no listener to
    // impersonate and no session token for the page to hold.
    return true;
  }
}
