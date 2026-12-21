import { useEffect, useRef, useState } from 'react';
import { Masked } from '../../private-display.js';
import type { Transport } from '../../transport.js';

export interface AmbiguousTerm {
  kind: 'amount' | 'date';
  first: string;
  second: string;
}

export interface RecognitionResult {
  text: string;
  segments: readonly { text: string; confidence: number }[];
  ambiguousTerms?: readonly AmbiguousTerm[];
}

export interface OneShotRecognizer {
  start(): Promise<{ ok: true; value: null } | { ok: false; error: 'NOT_SET_UP' | 'TIMEOUT' | 'UNREADABLE' }>;
  stopAndRecognize(): Promise<
    { ok: true; value: RecognitionResult } | { ok: false; error: 'NOT_SET_UP' | 'TIMEOUT' | 'UNREADABLE' }
  >;
  finish(input: { keepAudio: boolean }): Promise<void>;
}

export interface DocumentCorrection {
  model: string;
  purchaseDate: string;
}

interface VoiceAnswer {
  question: string;
  answer: string;
  source: {
    label: string;
    excerpt: string;
    region: { page: number; x: number; y: number; w: number; h: number };
    pageImage?: { mime: string; contentBase64: string; width: number; height: number };
  };
  missingRegistrationCondition: string | null;
}

type Stage = 'idle' | 'listening' | 'recognizing' | 'confirming' | 'answering' | 'answered' | 'error';

function readEnvelope(value: unknown): { ok: boolean; data: unknown; message: string } {
  if (typeof value !== 'object' || value === null) return { ok: false, data: null, message: '' };
  const env = value as { success?: unknown; data?: unknown; error?: { message?: unknown } | null };
  const message = typeof env.error?.message === 'string' ? env.error.message : '';
  return { ok: env.success === true, data: env.data, message };
}

const GENERIC_ANSWER_ERROR = 'Could not answer that question.';

/**
 * The line shown when a question gets no answer: the server's own reason when it gave one
 * (a host refusal reads "CODE: message"; a passed-through envelope carries its message),
 * the generic line when there is nothing specific to say.
 */
function answerErrorText(res: { ok: true; value: unknown } | { ok: false; error: string }): string {
  const raw = res.ok ? readEnvelope(res.value).message : res.error.replace(/^[A-Z_]+: /, '');
  const reason = raw.trim();
  if (reason === '' || /^HTTP \d+$/.test(reason) || reason === 'network' || reason === 'MAIN_PROCESS_ERROR') return GENERIC_ANSWER_ERROR;
  return `${GENERIC_ANSWER_ERROR} ${reason}`;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function validAnswer(value: unknown): VoiceAnswer | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const source = v['source'] as Record<string, unknown> | undefined;
  const region = source?.['region'] as Record<string, unknown> | undefined;
  if (
    typeof v['question'] !== 'string' ||
    typeof v['answer'] !== 'string' ||
    source === undefined ||
    typeof source['label'] !== 'string' ||
    typeof source['excerpt'] !== 'string' ||
    region === undefined ||
    !isFiniteNumber(region['page']) ||
    !isFiniteNumber(region['x']) ||
    !isFiniteNumber(region['y']) ||
    !isFiniteNumber(region['w']) ||
    region['w'] <= 0 ||
    !isFiniteNumber(region['h']) ||
    region['h'] <= 0
  ) {
    return null;
  }
  const missing = v['missingRegistrationCondition'];
  const pageImage = source['pageImage'] as Record<string, unknown> | undefined;
  const validPageImage =
    pageImage !== undefined &&
    typeof pageImage['mime'] === 'string' &&
    /^image\/(png|jpeg|webp)$/.test(pageImage['mime']) &&
    typeof pageImage['contentBase64'] === 'string' &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(pageImage['contentBase64']) &&
    isFiniteNumber(pageImage['width']) &&
    pageImage['width'] > 0 &&
    isFiniteNumber(pageImage['height']) &&
    pageImage['height'] > 0;
  const sourceOut: VoiceAnswer['source'] = {
    label: source['label'],
    excerpt: source['excerpt'],
    region: { page: region['page'], x: region['x'], y: region['y'], w: region['w'], h: region['h'] },
  };
  if (validPageImage) {
    sourceOut.pageImage = {
      mime: pageImage['mime'] as string,
      contentBase64: pageImage['contentBase64'] as string,
      width: pageImage['width'] as number,
      height: pageImage['height'] as number,
    };
  }
  return {
    question: v['question'],
    answer: v['answer'],
    source: sourceOut,
    missingRegistrationCondition: typeof missing === 'string' ? missing : null,
  };
}

function validTerms(value: readonly AmbiguousTerm[] | undefined): readonly AmbiguousTerm[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (term) =>
      typeof term === 'object' &&
      term !== null &&
      (term.kind === 'amount' || term.kind === 'date') &&
      typeof term.first === 'string' &&
      term.first.length > 0 &&
      typeof term.second === 'string' &&
      term.second.length > 0,
  );
}

function englishOnly(text: string): boolean {
  // The desktop engine is pinned to English. This guard catches a wrong-route
  // result instead of silently presenting another language as English.
  return (
    text.trim().length > 0 &&
    !/[\u0400-\u04ff\u0590-\u05ff\u0600-\u06ff\u0900-\u097f\u0b80-\u0bff\u4e00-\u9fff]/.test(text)
  );
}

function applyTermChoice(text: string, term: AmbiguousTerm, choice: 'first' | 'second'): string {
  if (choice === 'first') return text;
  const index = text.indexOf(term.first);
  if (index < 0) return text;
  return `${text.slice(0, index)}${term.second}${text.slice(index + term.first.length)}`;
}

function resolvedTranscript(
  recognition: RecognitionResult,
  choices: Readonly<Record<number, 'first' | 'second'>>,
): string {
  return validTerms(recognition.ambiguousTerms).reduce((text, term, index) => {
    return applyTermChoice(text, term, choices[index] ?? 'first');
  }, recognition.text);
}

function splitExcerpt(excerpt: string): { lead: string; highlighted: string } {
  const index = excerpt.lastIndexOf(' ');
  if (index < 0) return { lead: '', highlighted: excerpt };
  return { lead: excerpt.slice(0, index), highlighted: excerpt.slice(index + 1) };
}

function RegionPreview({ source }: { source: VoiceAnswer['source'] }) {
  const image = source.pageImage;
  const region = source.region;
  if (image === undefined) {
    return <p>Document region preview is not available.</p>;
  }
  return (
    <div
      data-testid="voice-region-preview"
      className="relative w-full overflow-hidden rounded border border-line bg-card"
      style={{ aspectRatio: `${region.w} / ${region.h}` }}
    >
      <img
        src={`data:${image.mime};base64,${image.contentBase64}`}
        alt="Document region used"
        className="absolute max-w-none"
        style={{
          width: `${(image.width / region.w) * 100}%`,
          left: `-${(region.x / region.w) * 100}%`,
          top: `-${(region.y / region.h) * 100}%`,
        }}
      />
    </div>
  );
}

function AnswerCard({
  answer,
  onSetReminder,
}: {
  answer: VoiceAnswer;
  onSetReminder?: (() => void) | undefined;
}) {
  const excerpt = splitExcerpt(answer.source.excerpt);
  const region = answer.source.region;
  return (
    <article
      data-testid="voice-answer-card"
      className="mx-auto my-4 max-w-2xl rounded-2xl border border-line bg-[var(--lo-card)] p-4 shadow-sm"
      aria-label="Answer"
    >
      <h3 className="mb-2 text-xl font-semibold tracking-tight">Answer</h3>
      <p>
        <Masked>{answer.answer}</Masked>
      </p>
      <p data-testid="voice-document-region">
        Document region: page {region.page}, x {region.x}, y {region.y}, width {region.w}, height {region.h}
      </p>
      <RegionPreview source={answer.source} />
      <p>
        {answer.source.label}:{' '}
        {excerpt.lead !== '' ? (
          <>
            <Masked>{`${excerpt.lead} `}</Masked>
          </>
        ) : null}
        <mark>
          <Masked>{excerpt.highlighted}</Masked>
        </mark>
      </p>
      {answer.missingRegistrationCondition !== null ? (
        <p>Missing registration condition: {answer.missingRegistrationCondition}</p>
      ) : null}
      <button type="button" disabled={onSetReminder === undefined} onClick={onSetReminder}>
        Set a reminder
      </button>
      {onSetReminder === undefined ? <p>Reminders are not set up.</p> : null}
    </article>
  );
}

function DocumentCorrectionForm({
  onCorrectDocument,
  onDone,
}: {
  onCorrectDocument: (correction: DocumentCorrection) => void | Promise<void>;
  onDone: () => void;
}) {
  const [model, setModel] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const correction = { model: model.trim(), purchaseDate };
    if (correction.model === '' || !/^\d{4}-\d{2}-\d{2}$/.test(correction.purchaseDate)) {
      setError('Enter the model number and the purchase date.');
      return;
    }
    try {
      await onCorrectDocument(correction);
      onDone();
    } catch {
      setError('Could not save those corrections.');
    }
  }

  return (
    <section aria-label="Correct the document details">
      {error !== null ? <p role="alert">{error}</p> : null}
      <label htmlFor="corrected-voice-model">Model number</label>
      <input id="corrected-voice-model" value={model} onChange={(e) => setModel(e.target.value)} />
      <label htmlFor="corrected-voice-date">Purchase date</label>
      <input
        id="corrected-voice-date"
        type="date"
        value={purchaseDate}
        onChange={(e) => setPurchaseDate(e.target.value)}
      />
      <button type="button" onClick={() => void submit()}>
        Use these corrections
      </button>
    </section>
  );
}

function AmbiguityChoice({
  term,
  index,
  chosen,
  onChoose,
}: {
  term: AmbiguousTerm;
  index: number;
  chosen: 'first' | 'second' | undefined;
  onChoose: (index: number, choice: 'first' | 'second') => void;
}) {
  return (
    <div role="alert">
      <p>
        Did you mean {term.first} or {term.second}?
      </p>
      <button type="button" aria-pressed={chosen === 'first'} onClick={() => onChoose(index, 'first')}>
        Use {term.first}
      </button>
      <button type="button" aria-pressed={chosen === 'second'} onClick={() => onChoose(index, 'second')}>
        Use {term.second}
      </button>
    </div>
  );
}

export function VoiceQuestion({
  transport,
  recognizer,
  onSetReminder,
  onCorrectDocument,
}: {
  transport: Transport;
  recognizer: OneShotRecognizer;
  onSetReminder?: (() => void) | undefined;
  onCorrectDocument?: ((correction: DocumentCorrection) => void | Promise<void>) | undefined;
}) {
  const [stage, setStage] = useState<Stage>('idle');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [audioErrorText, setAudioErrorText] = useState<string | null>(null);
  const [recognition, setRecognition] = useState<RecognitionResult | null>(null);
  const [answer, setAnswer] = useState<VoiceAnswer | null>(null);
  const [choices, setChoices] = useState<Readonly<Record<number, 'first' | 'second'>>>({});
  const [keepAudio, setKeepAudio] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const [typedQuestion, setTypedQuestion] = useState('');
  const [hasRecording, setHasRecording] = useState(false);
  const audioStateRef = useRef({ hasRecording: false, keepAudio: false });

  useEffect(() => {
    audioStateRef.current = { hasRecording, keepAudio };
  }, [hasRecording, keepAudio]);

  useEffect(() => {
    return () => {
      const audio = audioStateRef.current;
      if (audio.hasRecording) {
        void recognizer.finish({ keepAudio: audio.keepAudio }).catch(() => undefined);
      }
    };
  }, [recognizer]);

  const terms = recognition === null ? [] : validTerms(recognition.ambiguousTerms);
  const unresolvedTerms = terms.some((_, index) => choices[index] === undefined);

  async function finishAudio() {
    if (!hasRecording) return;
    try {
      await recognizer.finish({ keepAudio });
      setHasRecording(false);
      setAudioErrorText(null);
    } catch {
      setAudioErrorText(
        keepAudio ? 'The recording could not be kept.' : 'The recording could not be deleted.',
      );
    }
  }

  async function startSpeaking() {
    await finishAudio();
    setErrorText(null);
    setAnswer(null);
    setRecognition(null);
    setChoices({});
    setCorrecting(false);
    const started = await recognizer.start();
    if (!started.ok) {
      setStage('error');
      setErrorText(
        started.error === 'NOT_SET_UP'
          ? 'Speech is not set up. Type the question below to find the same answer.'
          : 'That was not clear. Speak again.',
      );
      return;
    }
    setStage('listening');
  }

  async function stopSpeaking() {
    setStage('recognizing');
    const result = await recognizer.stopAndRecognize();
    setHasRecording(true);
    if (!result.ok) {
      setStage('error');
      setErrorText(
        result.error === 'NOT_SET_UP'
          ? 'Speech is not set up. Type the question below to find the same answer.'
          : 'That was not clear. Speak again.',
      );
      return;
    }
    if (!englishOnly(result.value.text)) {
      setStage('error');
      setErrorText('That was not clear. Speak again.');
      return;
    }
    setRecognition(result.value);
    setChoices({});
    setStage('confirming');
  }

  function correct() {
    setAnswer(null);
    setRecognition(null);
    setChoices({});
    setCorrecting(true);
    setStage('idle');
    void finishAudio();
  }

  async function confirmQuestion() {
    if (recognition === null || unresolvedTerms) return;
    const transcript = resolvedTranscript(recognition, choices);
    setStage('answering');
    try {
      const res = await transport.post('/v1/voice/questions', { transcript });
      const body = res.ok ? readEnvelope(res.value) : { ok: false, data: null };
      const parsed = body.ok ? validAnswer(body.data) : null;
      if (parsed === null) {
        setStage('error');
        setErrorText(answerErrorText(res));
      } else {
        setAnswer({ ...parsed, question: transcript });
        setStage('answered');
      }
    } finally {
      await finishAudio();
    }
  }

  function useTypedQuestion() {
    const text = typedQuestion.trim();
    if (!englishOnly(text)) return;
    setAnswer(null);
    setRecognition({ text, segments: [{ text, confidence: 1 }], ambiguousTerms: [] });
    setChoices({});
    setCorrecting(false);
    setStage('confirming');
  }

  const speakButton =
    stage === 'listening' ? (
      <button
        type="button"
        className="rounded-full border border-line px-4 py-2 text-sm font-medium"
        onClick={() => void stopSpeaking()}
      >
        Stop and recognise
      </button>
    ) : (
      <button
        type="button"
        className="rounded-full bg-[var(--lo-btn-primary-bg)] px-4 py-2 text-sm font-medium text-[var(--lo-btn-primary-ink)]"
        onClick={() => void startSpeaking()}
      >
        Speak
      </button>
    );

  return (
    <section aria-labelledby="voice-question-title">
      <h2 id="voice-question-title" className="mb-3 text-2xl font-semibold tracking-tight">
        Voice question
      </h2>
      <p>Ask one question about a document in this vault. English only.</p>
      <p>A spoken instruction never approves anything.</p>
      <p>
        {keepAudio ? 'This recording will be kept after the answer.' : 'Audio is deleted after the answer.'}
      </p>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          role="switch"
          aria-checked={keepAudio}
          className="rounded-full border border-line px-4 py-2 text-sm font-medium"
          onClick={() => setKeepAudio((keep) => !keep)}
        >
          Keep this recording
        </button>
        {speakButton}
      </div>
      {stage === 'listening' ? <p role="status">Listening…</p> : null}
      {stage === 'recognizing' || stage === 'answering' ? (
        <p role="status">Working out what you said…</p>
      ) : null}
      {errorText !== null && stage === 'error' ? <p role="alert">{errorText}</p> : null}
      {audioErrorText !== null ? <p role="alert">{audioErrorText}</p> : null}
      <div className="mb-4 flex flex-wrap items-end gap-2">
        <label htmlFor="typed-voice-question" className="text-sm font-medium">
          Type one question
        </label>
        <input
          id="typed-voice-question"
          className="min-w-64 flex-1 rounded-xl border border-line px-3 py-2"
          value={typedQuestion}
          onChange={(e) => setTypedQuestion(e.target.value)}
        />
        <button
          type="button"
          className="rounded-full border border-line px-4 py-2 text-sm font-medium"
          disabled={typedQuestion.trim() === ''}
          onClick={useTypedQuestion}
        >
          Use typed question
        </button>
      </div>
      {correcting ? (
        <section aria-label="Correct the recognised question" className="mb-4">
          <p>Speak the question again, or correct the document details.</p>
          <button
            type="button"
            className="rounded-full border border-line px-4 py-2 text-sm font-medium"
            onClick={() => void startSpeaking()}
          >
            Speak again
          </button>
          {onCorrectDocument !== undefined ? (
            <DocumentCorrectionForm
              onCorrectDocument={onCorrectDocument}
              onDone={() => setCorrecting(false)}
            />
          ) : null}
        </section>
      ) : null}
      {recognition !== null ? (
        <article
          data-testid="voice-question-card"
          className="mx-auto my-4 max-w-2xl rounded-2xl border border-line bg-[var(--lo-card)] p-4 shadow-sm"
          aria-label="Recognised question"
        >
          <h3 className="mb-2 text-xl font-semibold tracking-tight">Recognised question</h3>
          <p>{resolvedTranscript(recognition, choices)}</p>
          {stage !== 'answered' ? (
            <>
              {terms.map((term, index) => (
                <AmbiguityChoice
                  key={`${term.kind}-${term.first}-${term.second}`}
                  term={term}
                  index={index}
                  chosen={choices[index]}
                  onChoose={(termIndex, choice) =>
                    setChoices((current) => ({ ...current, [termIndex]: choice }))
                  }
                />
              ))}
              <button
                type="button"
                disabled={unresolvedTerms || stage === 'answering'}
                onClick={() => void confirmQuestion()}
              >
                Confirm question
              </button>
            </>
          ) : null}
          <button type="button" onClick={correct}>
            Correct
          </button>
        </article>
      ) : null}
      {answer !== null && stage === 'answered' ? (
        <AnswerCard answer={answer} onSetReminder={onSetReminder} />
      ) : null}
    </section>
  );
}
