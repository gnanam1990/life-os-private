// Every service reply is an ApiEnvelope: { success, data, error, meta }.
export function unwrapData(value: unknown): unknown | null {
  if (typeof value !== 'object' || value === null) return null;
  const env = value as { success?: unknown; data?: unknown };
  if (env.success !== true) return null;
  return env.data ?? null;
}
