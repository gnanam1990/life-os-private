// Whether this device has a speech worker. Plain configuration checks, kept apart from the voice
// flow so the composer can ask "is voice set up?" without loading it (it loads on first use).

interface SpeechSettings {
  workerUrl: string;
  token: string;
}

/** The speech worker and session token, or null when voice is not set up on this device. */
export function speechSettings(): SpeechSettings | null {
  const workerUrl = import.meta.env['VITE_SPEECH_WORKER_URL'] as string | undefined;
  const token = (globalThis as { __LIFEOS_SESSION_TOKEN__?: string }).__LIFEOS_SESSION_TOKEN__ ?? (import.meta.env['VITE_SESSION_TOKEN'] as string | undefined);
  if (workerUrl === undefined || token === undefined) return null;
  return { workerUrl, token };
}

/** True when a speech worker is configured on this device. */
export function speechConfigured(): boolean {
  return speechSettings() !== null;
}
