import { useMemo } from 'react';
import type { Transport } from '../../transport.js';
import { speechRecognizer } from './speech-recognizer.js';
import { VoiceQuestion } from './voice-question.js';

/** The voice question inside the composer's sheet; loaded the first time the sheet opens. */
export function ComposerVoice({ transport }: { transport: Transport }) {
  const recognizer = useMemo(speechRecognizer, []);
  return <VoiceQuestion transport={transport} recognizer={recognizer} />;
}
