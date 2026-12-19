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
  constructor(private readonly bridge: IpcBridge) {}

  async request(method: string, path: string, body?: unknown): Promise<TransportResult> {
    const result = await this.bridge.invoke(`${method} ${path}`, body);
    if (!result.ok) return { ok: false, error: result.error };
    return { ok: true, status: 200, value: result.value };
  }
}
