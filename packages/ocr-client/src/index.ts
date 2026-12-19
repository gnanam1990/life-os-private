export const packageName = '@lifeos/ocr-client';
import { OcrReadingSchema } from '@lifeos/contracts';
import type { OcrReading } from '@lifeos/contracts';

export type OcrResult =
  | { ok: true; reading: OcrReading }
  | { ok: false; reason: 'NOT_SET_UP' | 'UNREADABLE' };

export interface FetchLike {
  (input: string, init?: { method?: string; body?: string; signal?: AbortSignal }): Promise<{
    ok: boolean;
    json(): Promise<unknown>;
  }>;
}

const WORKER_PATH = '/read';
const TIMEOUT_MS = 30_000;

// OcrClient port: reads an invoice via the loopback worker. A missing worker,
// a timeout or a bad payload returns NOT_SET_UP; typed entry stays available.
export class OcrClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;

  constructor(baseUrl: string, fetchImpl?: FetchLike) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.fetchImpl = fetchImpl ?? (globalThis.fetch as unknown as FetchLike);
  }

  async readInvoice(path: string): Promise<OcrResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await this.fetchImpl(`${this.baseUrl}${WORKER_PATH}`, {
        method: 'POST',
        body: JSON.stringify({ path }),
        signal: controller.signal,
      });
      if (!res.ok) return { ok: false, reason: 'UNREADABLE' };
      const body = await res.json();
      const parsed = OcrReadingSchema.safeParse(body);
      if (!parsed.success) return { ok: false, reason: 'UNREADABLE' };
      return { ok: true, reading: parsed.data };
    } catch {
      // Worker down, timed out or unreachable: the app falls back to typed entry.
      return { ok: false, reason: 'NOT_SET_UP' };
    } finally {
      clearTimeout(timer);
    }
  }
}
