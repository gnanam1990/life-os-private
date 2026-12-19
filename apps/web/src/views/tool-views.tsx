import { useMemo } from 'react';
import { RecoveryScreen } from '../features/recovery/recovery-screen.js';
import { RecoveryShell } from '../features/recovery/recovery-shell.js';
import { VoiceQuestion } from '../features/voice/index.js';
import { speechRecognizer } from '../features/voice/speech-recognizer.js';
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
