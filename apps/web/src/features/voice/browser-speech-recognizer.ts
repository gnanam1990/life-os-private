import type { OneShotRecognizer, RecognitionResult } from './voice-question.js';

export interface SpeechFetchResponse {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}

export interface SpeechFetch {
  (
    input: string,
    init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal },
  ): Promise<SpeechFetchResponse>;
}

export type KeepRecording = (audio: Uint8Array, mime: string) => Promise<void>;

const TIMEOUT_MS = 30_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 8192;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.slice(index, index + chunkSize));
  }
  return btoa(binary);
}

function supportedMime(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return '';
  return (
    ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((mime) =>
      MediaRecorder.isTypeSupported(mime),
    ) ?? ''
  );
}

function validTranscript(value: unknown): RecognitionResult | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (typeof v['text'] !== 'string' || !Array.isArray(v['segments'])) return null;
  const segments: { text: string; confidence: number }[] = [];
  for (const raw of v['segments'] as unknown[]) {
    if (typeof raw !== 'object' || raw === null) return null;
    const segment = raw as Record<string, unknown>;
    if (typeof segment['text'] !== 'string' || typeof segment['confidence'] !== 'number') return null;
    segments.push({ text: segment['text'], confidence: segment['confidence'] });
  }
  const result: RecognitionResult = { text: v['text'], segments };
  if (Array.isArray(v['ambiguousTerms'])) {
    const terms = (v['ambiguousTerms'] as unknown[]).flatMap((raw) => {
      if (typeof raw !== 'object' || raw === null) return [];
      const term = raw as Record<string, unknown>;
      const kind = term['kind'];
      if (
        (kind === 'amount' || kind === 'date') &&
        typeof term['first'] === 'string' &&
        typeof term['second'] === 'string'
      ) {
        const termKind: 'amount' | 'date' = kind === 'amount' ? 'amount' : 'date';
        return [{ kind: termKind, first: term['first'], second: term['second'] }];
      }
      return [];
    });
    return { ...result, ambiguousTerms: terms };
  }
  return result;
}

// One-shot desktop recognizer. It records only after Speak, sends the bytes
// once to the loopback worker, and drops its local copy in finish(). Keeping
// is delegated to the host's encrypted keeper; this class never writes a file.
export class BrowserSpeechRecognizer implements OneShotRecognizer {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private audioBytes: Uint8Array | null = null;
  private audioMime = '';
  private readonly workerUrl: string;
  private readonly token: string;
  private readonly keepRecording: KeepRecording | undefined;
  private readonly fetchImpl: SpeechFetch;

  constructor(workerUrl: string, token: string, keepRecording?: KeepRecording, fetchImpl?: SpeechFetch) {
    this.workerUrl = workerUrl.replace(/\/$/, '');
    this.token = token;
    this.keepRecording = keepRecording;
    this.fetchImpl = fetchImpl ?? (globalThis.fetch as unknown as SpeechFetch);
  }

  async start() {
    if (
      typeof navigator === 'undefined' ||
      navigator.mediaDevices?.getUserMedia === undefined ||
      typeof MediaRecorder === 'undefined'
    ) {
      return { ok: false as const, error: 'NOT_SET_UP' as const };
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.chunks = [];
      this.audioBytes = null;
      this.audioMime = supportedMime();
      const options = this.audioMime === '' ? undefined : { mimeType: this.audioMime };
      this.recorder = new MediaRecorder(this.stream, options);
      this.recorder.addEventListener('dataavailable', (event) => {
        if (event.data.size > 0) this.chunks.push(event.data);
      });
      this.recorder.start();
      return { ok: true as const, value: null };
    } catch {
      this.stopTracks();
      return { ok: false as const, error: 'NOT_SET_UP' as const };
    }
  }

  async stopAndRecognize() {
    const recorder = this.recorder;
    if (recorder === null) return { ok: false as const, error: 'NOT_SET_UP' as const };
    try {
      const blob = await this.stopBlob(recorder);
      this.stopTracks();
      this.audioBytes = new Uint8Array(await blob.arrayBuffer());
      this.audioMime = blob.type || this.audioMime || 'application/octet-stream';
      return await this.transcribe(this.audioBytes, this.audioMime);
    } catch {
      this.stopTracks();
      return { ok: false as const, error: 'UNREADABLE' as const };
    }
  }

  async finish(input: { keepAudio: boolean }): Promise<void> {
    const bytes = this.audioBytes;
    const mime = this.audioMime;
    this.audioBytes = null;
    this.audioMime = '';
    this.chunks = [];
    if (input.keepAudio && bytes !== null && this.keepRecording !== undefined) {
      await this.keepRecording(bytes, mime);
    }
  }

  private stopBlob(recorder: MediaRecorder): Promise<Blob> {
    return new Promise((resolve, reject) => {
      recorder.addEventListener('stop', () => resolve(new Blob(this.chunks, { type: this.audioMime })), {
        once: true,
      });
      recorder.addEventListener('error', () => reject(new Error('recording failed')), { once: true });
      recorder.stop();
    });
  }

  private stopTracks(): void {
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.stream = null;
    this.recorder = null;
  }

  private async transcribe(bytes: Uint8Array, mime: string) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await this.fetchImpl(`${this.workerUrl}/transcribe`, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ content_b64: bytesToBase64(bytes), mime }),
        signal: controller.signal,
      });
      if (!response.ok)
        return {
          ok: false as const,
          error: response.status === 503 ? ('NOT_SET_UP' as const) : ('UNREADABLE' as const),
        };
      const parsed = validTranscript(await response.json());
      if (parsed === null) return { ok: false as const, error: 'UNREADABLE' as const };
      return { ok: true as const, value: parsed };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError')
        return { ok: false as const, error: 'TIMEOUT' as const };
      return { ok: false as const, error: 'NOT_SET_UP' as const };
    } finally {
      clearTimeout(timer);
    }
  }
}
