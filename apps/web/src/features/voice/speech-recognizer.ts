import { BrowserSpeechRecognizer } from './browser-speech-recognizer.js';
import { speechSettings } from './speech-config.js';
import type { OneShotRecognizer } from './voice-question.js';

/** No speech worker is configured on this device: every attempt says so plainly. */
const notSetUp: OneShotRecognizer = {
  start: async () => ({ ok: false, error: 'NOT_SET_UP' }),
  stopAndRecognize: async () => ({ ok: false, error: 'NOT_SET_UP' }),
  finish: async () => {},
};

/** The recognizer for this device: the browser one when a speech worker is configured. */
export function speechRecognizer(): OneShotRecognizer {
  const settings = speechSettings();
  if (settings === null) return notSetUp;
  return new BrowserSpeechRecognizer(settings.workerUrl, settings.token);
}
