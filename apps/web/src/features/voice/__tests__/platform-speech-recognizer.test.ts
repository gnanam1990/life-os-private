import { describe, expect, it } from 'vitest';
import type { SpeechClient } from '@lifeos/contracts';
import { PlatformSpeechRecognizer, type OneShotAudioCapture } from '../platform-speech-recognizer.js';

function captureWith(bytes: Uint8Array): OneShotAudioCapture & { discarded: number } {
  return {
    discarded: 0,
    async start() {
      return { ok: true, value: null };
    },
    async stop() {
      return { ok: true, value: { audio: bytes, mime: 'audio/wav' } };
    },
    async discard() {
      this.discarded += 1;
    },
  };
}

function speechClient(calls: { bytes: Uint8Array; mime: string }[]): SpeechClient {
  return {
    async transcribe(audio, mime) {
      calls.push({ bytes: audio, mime });
      return {
        ok: true,
        value: {
          text: 'Did the invoice total 1500 on 2026-11-02?',
          segments: [{ text: 'Did the invoice total 1500 on 2026-11-02?', confidence: 0.9 }],
          ambiguousTerms: [{ kind: 'amount', first: '1500', second: '15000' }],
        },
      };
    },
  };
}

describe('PlatformSpeechRecognizer', () => {
  it('uses the platform SpeechClient behind the one-shot recognizer boundary', async () => {
    const calls: { bytes: Uint8Array; mime: string }[] = [];
    const bytes = new Uint8Array([1, 2, 3]);
    const recognizer = new PlatformSpeechRecognizer(captureWith(bytes), speechClient(calls));
    expect(await recognizer.start()).toEqual({ ok: true, value: null });
    const result = await recognizer.stopAndRecognize();
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.text).toContain('invoice total');
      expect(result.value.ambiguousTerms?.[0]?.second).toBe('15000');
    }
    expect(calls).toHaveLength(1);
    expect(Array.from(calls[0]?.bytes ?? [])).toEqual([1, 2, 3]);
    expect(calls[0]?.mime).toBe('audio/wav');
  });

  it('discards captured audio by default and hands it to the keeper only when kept', async () => {
    const bytes = new Uint8Array([4, 5]);
    const kept: Uint8Array[] = [];
    const capture = captureWith(bytes);
    const recognizer = new PlatformSpeechRecognizer(capture, speechClient([]), async (audio) => {
      kept.push(audio);
    });
    await recognizer.start();
    await recognizer.stopAndRecognize();
    await recognizer.finish({ keepAudio: false });
    expect(kept).toHaveLength(0);
    expect(capture.discarded).toBe(1);

    await recognizer.start();
    await recognizer.stopAndRecognize();
    await recognizer.finish({ keepAudio: true });
    expect(kept).toHaveLength(1);
    await recognizer.finish({ keepAudio: true });
    expect(kept).toHaveLength(1);
  });
});
