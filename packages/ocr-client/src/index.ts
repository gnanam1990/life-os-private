export const packageName = '@lifeos/ocr-client';
import { OcrReadingSchema } from '@lifeos/contracts';
import type { OcrClient as OcrClientPort, OcrReading, Result } from '@lifeos/contracts';

export interface FetchLike {
  (input: string, init?: { method?: string; body?: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<{
    ok: boolean;
    json(): Promise<unknown>;
  }>;
}

const WORKER_PATH = '/read';
const TIMEOUT_MS = 30_000;

function base64Encode(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

// OcrClient port: reads an invoice via the loopback worker. The bytes travel
// in the request body; the worker never opens owner files. A missing worker,
// a timeout or a bad payload returns NOT_SET_UP / UNREADABLE; typed entry
// stays available.
export class OcrClient implements OcrClientPort {
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly fetchImpl: FetchLike;

  constructor(baseUrl: string, token: string, fetchImpl?: FetchLike) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.token = token;
    this.fetchImpl = fetchImpl ?? (globalThis.fetch as unknown as FetchLike);
  }

  async read(file: Uint8Array, mime: string): Promise<Result<OcrReading, 'NOT_SET_UP' | 'TIMEOUT' | 'UNREADABLE'>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await this.fetchImpl(`${this.baseUrl}${WORKER_PATH}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ content_b64: base64Encode(file), mime }),
        signal: controller.signal,
      });
      if (!res.ok) return { ok: false, error: 'UNREADABLE' };
      const body = await res.json();
      const parsed = OcrReadingSchema.safeParse(body);
      if (!parsed.success) return { ok: false, error: 'UNREADABLE' };
      return { ok: true, value: parsed.data };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return { ok: false, error: 'TIMEOUT' };
      // Worker down or unreachable: the app falls back to typed entry.
      return { ok: false, error: 'NOT_SET_UP' };
    } finally {
      clearTimeout(timer);
    }
  }
}
