export interface ApiFailure {
  ok: false;
  error: string;
}

export interface ApiSuccess<T> {
  ok: true;
  value: T;
}

export type ApiResult<T> = ApiSuccess<T> | ApiFailure;

interface ErrorBody {
  message?: unknown;
  code?: unknown;
}

export function unwrapEnvelope<T>(value: unknown): ApiResult<T> {
  if (typeof value !== 'object' || value === null) return { ok: false, error: 'the service returned an unreadable reply' };
  const envelope = value as { success?: unknown; data?: unknown; error?: unknown };
  if (envelope.success === true) return { ok: true, value: envelope.data as T };
  const error = typeof envelope.error === 'object' && envelope.error !== null ? (envelope.error as ErrorBody) : null;
  if (typeof error?.message === 'string' && error.message.length > 0) return { ok: false, error: error.message };
  if (typeof error?.code === 'string' && error.code.length > 0) return { ok: false, error: error.code };
  return { ok: false, error: 'the service refused the request' };
}
