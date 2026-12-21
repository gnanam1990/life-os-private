// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Transport } from '../../../transport.js';
import { VoiceQuestion, type OneShotRecognizer, type RecognitionResult } from '../voice-question.js';

afterEach(cleanup);

function envelope(data: unknown) {
  return { success: true, data, error: null, meta: {} };
}

function recognition(overrides: Partial<RecognitionResult> = {}): RecognitionResult {
  return {
    text: 'Did the invoice total 1500 on 2026-11-02?',
    segments: [{ text: 'Did the invoice total 1500 on 2026-11-02?', confidence: 0.92 }],
    ambiguousTerms: [{ kind: 'amount', first: '1500', second: '15000' }],
    ...overrides,
  };
}

function recognizerWith(result: RecognitionResult, finishCalls: boolean[] = []): OneShotRecognizer {
  return {
    async start() {
      return { ok: true, value: null };
    },
    async stopAndRecognize() {
      return { ok: true, value: result };
    },
    async finish(input) {
      finishCalls.push(input.keepAudio);
    },
  };
}

const ANSWER = {
  question: 'Did the invoice total 1500 on 2026-11-02?',
  answer: 'The invoice total is 15.00 INR.',
  source: {
    label: 'Invoice total',
    excerpt: 'Grand total paid: 1500',
    region: { page: 1, x: 20, y: 120, w: 240, h: 28 },
    pageImage: {
      mime: 'image/png',
      contentBase64:
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      width: 1,
      height: 1,
    },
  },
  missingRegistrationCondition: null,
};

function transportWithAnswer(posts: { path: string; body: unknown }[] = []): Transport {
  return {
    async get() {
      return { ok: false, error: 'not used' };
    },
    async post(path: string, body: unknown) {
      posts.push({ path, body });
      if (path === '/v1/voice/questions') return { ok: true, value: envelope(ANSWER) };
      return { ok: false, error: 'not found' };
    },
    async patch() {
      return { ok: false, error: 'not used' };
    },
    async put() {
      return { ok: false, error: 'not used' };
    },
  };
}

async function speakOnce() {
  fireEvent.click(await screen.findByRole('button', { name: 'Speak' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Stop and recognise' }));
  await screen.findByTestId('voice-question-card');
}

describe('W10: an ambiguous spoken amount', () => {
  it('is read back and confirmed in context; speech never infers approval', async () => {
    const finishCalls: boolean[] = [];
    const posts: { path: string; body: unknown }[] = [];
    render(
      <VoiceQuestion
        transport={transportWithAnswer(posts)}
        recognizer={recognizerWith(recognition(), finishCalls)}
      />,
    );

    expect(screen.getByText('Ask one question about a document in this vault. English only.')).toBeTruthy();
    expect(screen.getByText('A spoken instruction never approves anything.')).toBeTruthy();
    await speakOnce();

    expect(await screen.findByText('Did you mean 1500 or 15000?')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Confirm question' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Use 1500' }));
    expect(screen.getByRole('button', { name: 'Confirm question' })).toHaveProperty('disabled', false);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm question' }));

    expect(await screen.findByText('The invoice total is 15.00 INR.')).toBeTruthy();
    expect(posts).toHaveLength(1);
    expect(posts[0]?.path).toBe('/v1/voice/questions');
    expect(posts.some((p) => p.path.includes('/approve'))).toBe(false);
    expect(screen.queryByRole('button', { name: /approve/i })).toBeNull();
    expect(finishCalls).toEqual([false]);
  });
});

describe('voice question screen', () => {
  it('holds one question and one answer card, with no thread', async () => {
    render(
      <VoiceQuestion
        transport={transportWithAnswer()}
        recognizer={recognizerWith(recognition({ ambiguousTerms: [] }))}
      />,
    );
    await speakOnce();
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm question' }));
    await screen.findByText('The invoice total is 15.00 INR.');

    expect(screen.getAllByTestId('voice-question-card')).toHaveLength(1);
    expect(screen.getAllByTestId('voice-answer-card')).toHaveLength(1);
    expect(screen.queryByTestId('voice-thread')).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.getByTestId('voice-document-region').textContent).toContain('page 1');
    expect(screen.getByTestId('voice-region-preview')).toBeTruthy();
    expect(screen.getByText(/Grand total paid:/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Set a reminder' })).toBeTruthy();
  });

  it('a new question replaces the last answer instead of keeping history', async () => {
    render(
      <VoiceQuestion
        transport={transportWithAnswer()}
        recognizer={recognizerWith(recognition({ ambiguousTerms: [] }))}
      />,
    );
    await speakOnce();
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm question' }));
    await screen.findByText('The invoice total is 15.00 INR.');

    fireEvent.click(screen.getByRole('button', { name: 'Correct' }));
    await speakOnce();
    expect(screen.queryByText('The invoice total is 15.00 INR.')).toBeNull();
    expect(screen.getAllByTestId('voice-question-card')).toHaveLength(1);
    expect(screen.queryByTestId('voice-thread')).toBeNull();
  });

  it('discards a recording when the owner corrects before confirming', async () => {
    const finishCalls: boolean[] = [];
    render(
      <VoiceQuestion
        transport={transportWithAnswer()}
        recognizer={recognizerWith(recognition({ ambiguousTerms: [] }), finishCalls)}
      />,
    );
    await speakOnce();
    fireEvent.click(await screen.findByRole('button', { name: 'Correct' }));
    await waitFor(() => expect(finishCalls).toEqual([false]));
  });

  it('discards an unfinished recording when the screen unmounts', async () => {
    const finishCalls: boolean[] = [];
    const { unmount } = render(
      <VoiceQuestion
        transport={transportWithAnswer()}
        recognizer={recognizerWith(recognition({ ambiguousTerms: [] }), finishCalls)}
      />,
    );
    await speakOnce();
    unmount();
    await waitFor(() => expect(finishCalls).toEqual([false]));
  });

  it('audio is kept only when the owner switches Keep this recording on', async () => {
    const finishCalls: boolean[] = [];
    render(
      <VoiceQuestion
        transport={transportWithAnswer()}
        recognizer={recognizerWith(recognition({ ambiguousTerms: [] }), finishCalls)}
      />,
    );
    expect(screen.getByText('Audio is deleted after the answer.')).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Keep this recording' }));
    await speakOnce();
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm question' }));
    await screen.findByText('The invoice total is 15.00 INR.');
    expect(finishCalls).toEqual([true]);
  });

  it('speech setup and unclear speech errors read exactly', async () => {
    const notSetUp: OneShotRecognizer = {
      async start() {
        return { ok: false, error: 'NOT_SET_UP' };
      },
      async stopAndRecognize() {
        return { ok: false, error: 'NOT_SET_UP' };
      },
      async finish() {},
    };
    render(<VoiceQuestion transport={transportWithAnswer()} recognizer={notSetUp} />);
    fireEvent.click(screen.getByRole('button', { name: 'Speak' }));
    expect(
      await screen.findByText('Speech is not set up. Type the question below to find the same answer.'),
    ).toBeTruthy();
    cleanup();

    const unclear: OneShotRecognizer = {
      async start() {
        return { ok: true, value: null };
      },
      async stopAndRecognize() {
        return { ok: false, error: 'UNREADABLE' };
      },
      async finish() {},
    };
    render(<VoiceQuestion transport={transportWithAnswer()} recognizer={unclear} />);
    fireEvent.click(screen.getByRole('button', { name: 'Speak' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Stop and recognise' }));
    expect(await screen.findByText('That was not clear. Speak again.')).toBeTruthy();
  });
});

describe('voice correction', () => {
  it('offers speaking again even when document correction is unavailable', async () => {
    render(
      <VoiceQuestion
        transport={transportWithAnswer()}
        recognizer={recognizerWith(recognition({ ambiguousTerms: [] }))}
      />,
    );
    await speakOnce();
    fireEvent.click(await screen.findByRole('button', { name: 'Correct' }));
    expect(await screen.findByRole('button', { name: 'Speak again' })).toBeTruthy();
  });

  it('hands model and purchase-date corrections to the host instead of using dead controls', async () => {
    const corrections: { model: string; purchaseDate: string }[] = [];
    render(
      <VoiceQuestion
        transport={transportWithAnswer()}
        recognizer={recognizerWith(recognition({ ambiguousTerms: [] }))}
        onCorrectDocument={(correction) => {
          corrections.push(correction);
        }}
      />,
    );
    await speakOnce();
    fireEvent.click(await screen.findByRole('button', { name: 'Correct' }));
    fireEvent.change(await screen.findByLabelText('Model number'), { target: { value: 'WAWH8660EW' } });
    fireEvent.change(screen.getByLabelText('Purchase date'), { target: { value: '2026-11-02' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use these corrections' }));
    expect(corrections).toEqual([{ model: 'WAWH8660EW', purchaseDate: '2026-11-02' }]);
  });

  it('shows the server\'s reason when the question is refused, and the generic line only as a fallback', async () => {
    const replies: Array<{ ok: true; value: unknown } | { ok: false; error: string }> = [
      // The desktop and HTTP shells: a refusal arrives as a failure carrying "CODE: message".
      { ok: false, error: 'VALIDATION_FAILED: Ask about a stored amount or date.' },
      // A host that passes the refused envelope through.
      { ok: true, value: { success: false, data: null, error: { code: 'NOT_FOUND', message: 'No document in this vault matches.', fields: {} }, meta: {} } },
      // Nothing specific to say.
      { ok: false, error: 'HTTP 500' },
    ];
    const transport: Transport = {
      ...transportWithAnswer(),
      async post() {
        return replies.shift() ?? { ok: false, error: 'network' };
      },
    };
    render(<VoiceQuestion transport={transport} recognizer={recognizerWith(recognition({ ambiguousTerms: [] }))} />);

    await speakOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm question' }));
    expect(await screen.findByText('Could not answer that question. Ask about a stored amount or date.')).toBeTruthy();

    await speakOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm question' }));
    expect(await screen.findByText('Could not answer that question. No document in this vault matches.')).toBeTruthy();

    await speakOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm question' }));
    expect(await screen.findByText('Could not answer that question.')).toBeTruthy();
  });
});
