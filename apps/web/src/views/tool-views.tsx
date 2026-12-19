import { useMemo } from 'react';
import { RecoveryScreen } from '../features/recovery/recovery-screen.js';
import { RecoveryShell } from '../features/recovery/recovery-shell.js';
import { BrowserSpeechRecognizer, VoiceQuestion, type OneShotRecognizer } from '../features/voice/index.js';
import { usePrivateDisplay } from '../private-display.js';
import type { Transport } from '../transport.js';

export function RecoveryView({ transport }: { transport: Transport }) {
  const privateDisplay = usePrivateDisplay();
  return (
    <RecoveryShell transport={transport}>
      <RecoveryScreen transport={transport} privateDisplay={privateDisplay} />
    </RecoveryShell>
  );
}

/** No speech worker is configured on this device: every attempt says so plainly. */
const notSetUp: OneShotRecognizer = {
  start: async () => ({ ok: false, error: 'NOT_SET_UP' }),
  stopAndRecognize: async () => ({ ok: false, error: 'NOT_SET_UP' }),
  finish: async () => {},
};

/** True when a speech worker is configured on this device. */
export function speechConfigured(): boolean {
  return speechRecognizer() !== notSetUp;
}

export function speechRecognizer(): OneShotRecognizer {
  const workerUrl = import.meta.env['VITE_SPEECH_WORKER_URL'] as string | undefined;
  const token = (globalThis as { __LIFEOS_SESSION_TOKEN__?: string }).__LIFEOS_SESSION_TOKEN__ ?? (import.meta.env['VITE_SESSION_TOKEN'] as string | undefined);
  if (workerUrl === undefined || token === undefined) return notSetUp;
  return new BrowserSpeechRecognizer(workerUrl, token);
}

export function VoiceView({ transport }: { transport: Transport }) {
  const recognizer = useMemo(speechRecognizer, []);
  return (
    <section aria-label="Ask about a document">
      <h1>Ask about a document</h1>
      <p>Ask one spoken question about your newest invoice. The answer cites where on the page it came from.</p>
      <VoiceQuestion transport={transport} recognizer={recognizer} />
    </section>
  );
}
