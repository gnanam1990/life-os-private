import type { Result } from '@lifeos/contracts';

// The page talks to the main process over the context bridge. No network
// port is opened: the transport is an ipc invoke of `METHOD /path`.

export interface IpcBridge {
  invoke(method: string, params: unknown): Promise<Result<unknown, 'MAIN_PROCESS_ERROR'>>;
}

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
  async delete(path: string): Promise<{ ok: true; value: unknown } | { ok: false; error: string }> {
    const result = await this.request('DELETE', path);
    if (!result.ok) return { ok: false, error: result.error ?? 'MAIN_PROCESS_ERROR' };
    return { ok: true, value: result.value };
  }
}
