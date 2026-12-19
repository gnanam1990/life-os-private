import type { Transport, WriteOptions } from './transport.js';

// Typed calls over any Transport. Every reply is an ApiEnvelope; a refusal
// keeps its code so a screen can say why (NOT_SET_UP, LOCKED, ...).
export type ApiResult<T> =
  | { ok: true; data: T; meta: Record<string, unknown> }
  | { ok: false; code: string; message: string };

type Raw = { ok: true; value: unknown } | { ok: false; error: string };

function fromRaw<T>(raw: Raw): ApiResult<T> {
  if (!raw.ok) {
    const match = /^([A-Z_]+): (.*)$/s.exec(raw.error);
    return match ? { ok: false, code: match[1] as string, message: match[2] as string } : { ok: false, code: 'NETWORK', message: raw.error };
  }
  const env = raw.value as { success?: unknown; data?: unknown; meta?: unknown; error?: { code?: unknown; message?: unknown } | null } | null;
  if (env === null || typeof env !== 'object') return { ok: false, code: 'INTERNAL', message: 'the reply was not an envelope' };
  if (env.success !== true) {
    const code = typeof env.error?.code === 'string' ? env.error.code : 'INTERNAL';
    const message = typeof env.error?.message === 'string' ? env.error.message : 'request refused';
    return { ok: false, code, message };
  }
  const meta = typeof env.meta === 'object' && env.meta !== null ? (env.meta as Record<string, unknown>) : {};
  return { ok: true, data: env.data as T, meta };
}

/** Appends the record revision a write expects; every host reads it from the query. */
export function withRevision(path: string, revision: number): string {
  return `${path}${path.includes('?') ? '&' : '?'}expectedRevision=${revision}`;
}

/** A reply whose data fails `check` is a failure, never a half-drawn screen. */
export async function apiGet<T>(transport: Transport, path: string, check?: (data: unknown) => boolean): Promise<ApiResult<T>> {
  const res = fromRaw<T>(await transport.get(path));
  if (res.ok && check !== undefined && !check(res.data)) return { ok: false, code: 'INTERNAL', message: `unexpected reply from ${path.split('?')[0]}` };
  return res;
}

/** True when `data` is an object whose `key` holds an array. */
export function hasList(key: string): (data: unknown) => boolean {
  return (data) => typeof data === 'object' && data !== null && Array.isArray((data as Record<string, unknown>)[key]);
}

export async function apiPost<T>(transport: Transport, path: string, body: unknown, options?: WriteOptions): Promise<ApiResult<T>> {
  return fromRaw<T>(options === undefined ? await transport.post(path, body) : await transport.post(path, body, options));
}

export async function apiPatch<T>(transport: Transport, path: string, body: unknown, options?: WriteOptions): Promise<ApiResult<T>> {
  return fromRaw<T>(options === undefined ? await transport.patch(path, body) : await transport.patch(path, body, options));
}

export async function apiPut<T>(transport: Transport, path: string, body: unknown): Promise<ApiResult<T>> {
  return fromRaw<T>(await transport.put(path, JSON.stringify(body)));
}

export async function apiDelete<T>(transport: Transport, path: string): Promise<ApiResult<T>> {
  if (transport.delete === undefined) return { ok: false, code: 'NOT_SET_UP', message: 'this app host cannot delete records' };
  return fromRaw<T>(await transport.delete(path));
}

const PLAIN: Record<string, string> = {
  NOT_SET_UP: 'This is not set up yet.',
  LOCKED: 'The vault is locked.',
  MODEL_ROUTE_NONE: 'This workspace does not allow model calls.',
  SOURCE_UNAVAILABLE: 'The source did not answer.',
  CURRENCY_MISMATCH: 'That figure is in a different currency from the case.',
  CONFLICT: 'Someone changed this first. Reload and try again.',
  NETWORK: 'The app service could not be reached.',
};

/** One sentence for the owner, with the service's own reason after it. */
export function describeFailure(result: { code: string; message: string }): string {
  const plain = PLAIN[result.code];
  return plain === undefined ? `${result.code}: ${result.message}` : `${plain} (${result.message})`;
}
