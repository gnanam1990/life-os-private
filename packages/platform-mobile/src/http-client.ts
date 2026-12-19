import type { HttpClient, HttpRequest, HttpResponse, Result } from '@lifeos/contracts';

export interface NativeHttpLike {
  request(options: {
    url: string;
    method?: string;
    headers?: Record<string, string>;
    data?: unknown;
    responseType?: 'arraybuffer' | 'blob' | 'json' | 'text' | 'document';
    connectTimeout?: number;
    readTimeout?: number;
  }): Promise<{ status: number; headers: Record<string, string>; data: unknown; url: string }>;
}

function timeoutError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /timeout|timed out/i.test(message);
}

export class MobileHttpClient implements HttpClient {
  constructor(private readonly native: NativeHttpLike) {}

  async request(req: HttpRequest): Promise<Result<HttpResponse, 'TIMEOUT' | 'NETWORK'>> {
    try {
      const response = await this.native.request({
        url: req.url,
        method: req.method,
        headers: req.headers,
        ...(req.body !== undefined ? { data: req.body } : {}),
        responseType: 'text',
        connectTimeout: req.timeoutMs,
        readTimeout: req.timeoutMs,
      });
      const body = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      return { ok: true, value: { status: response.status, headers: response.headers, body } };
    } catch (error) {
      return { ok: false, error: timeoutError(error) ? 'TIMEOUT' : 'NETWORK' };
    }
  }
}
