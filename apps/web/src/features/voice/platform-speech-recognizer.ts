import type { Result, SpeechClient, Transcript } from '@lifeos/contracts';
import type { AmbiguousTerm, OneShotRecognizer, RecognitionResult } from './voice-question.js';

export interface CapturedAudio {
  audio: Uint8Array;
  mime: string;
}

export interface OneShotAudioCapture {
  start(): Promise<Result<null, 'NOT_SET_UP' | 'TIMEOUT' | 'UNREADABLE'>>;
  stop(): Promise<Result<CapturedAudio, 'NOT_SET_UP' | 'TIMEOUT' | 'UNREADABLE'>>;
  discard(): Promise<void>;
}

export type KeepCapturedAudio = (audio: Uint8Array, mime: string) => Promise<void>;

function validTerm(raw: unknown): AmbiguousTerm | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const term = raw as Record<string, unknown>;
  const kind = term['kind'];
  if (
    (kind === 'amount' || kind === 'date') &&
    typeof term['first'] === 'string' &&
    typeof term['second'] === 'string'
  ) {
    return { kind, first: term['first'], second: term['second'] };
  }
  return null;
}

function validTranscript(transcript: Transcript): RecognitionResult | null {
  if (
    typeof transcript.text !== 'string' ||
    transcript.text.trim() === '' ||
    !Array.isArray(transcript.segments)
  ) {
    return null;
  }
  const segments: { text: string; confidence: number }[] = [];
  for (const raw of transcript.segments) {
    if (
      typeof raw !== 'object' ||
      raw === null ||
      typeof raw.text !== 'string' ||
      typeof raw.confidence !== 'number' ||
      !Number.isFinite(raw.confidence)
    ) {
      return null;
    }
    segments.push({ text: raw.text, confidence: Math.max(0, Math.min(1, raw.confidence)) });
  }
  const extra = transcript as Transcript & { ambiguousTerms?: unknown };
  const result: RecognitionResult = { text: transcript.text.trim(), segments };
  if (Array.isArray(extra.ambiguousTerms)) {
    const terms = extra.ambiguousTerms.flatMap((raw) => {
      const term = validTerm(raw);
      return term === null ? [] : [term];
    });
    return { ...result, ambiguousTerms: terms };
  }
  return result;
}

// Phone/desktop adapter for the platform recogniser behind SpeechClient. The
// host owns microphone permission and capture; this class owns only the bytes
// for the recognition round and discards them unless the owner chose to keep.
export class PlatformSpeechRecognizer implements OneShotRecognizer {
  private audio: Uint8Array | null = null;
  private mime = '';

  constructor(
    private readonly capture: OneShotAudioCapture,
    private readonly speechClient: SpeechClient,
    private readonly keepCapturedAudio?: KeepCapturedAudio,
  ) {}

  async start() {
    return this.capture.start();
  }

  async stopAndRecognize() {
    const captured = await this.capture.stop();
    if (!captured.ok) return captured;
    this.audio = captured.value.audio;
    this.mime = captured.value.mime;
    const transcript = await this.speechClient.transcribe(captured.value.audio, captured.value.mime);
    if (!transcript.ok) return transcript;
    const valid = validTranscript(transcript.value);
    if (valid === null) return { ok: false as const, error: 'UNREADABLE' as const };
    return { ok: true as const, value: valid };
  }

  async finish(input: { keepAudio: boolean }): Promise<void> {
    const audio = this.audio;
    const mime = this.mime;
    this.audio = null;
    this.mime = '';
    await this.capture.discard();
    if (input.keepAudio && audio !== null && this.keepCapturedAudio !== undefined) {
      await this.keepCapturedAudio(audio, mime);
    }
  }
}
