import { useState, type CSSProperties } from 'react';
import { Button } from '../../components/ui/button.js';
import { StatusCard } from '../../components/ui/card-templates.js';
import { go } from '../../router.js';
import { CHOICES, ERRORS, lookup } from '../copy.js';
import type { ChoicesPart, ErrorPart } from '../types.js';

// Choice buttons and error parts. A choice runs exactly the intent it names; nothing is guessed.
// An error keeps the rest of the message and offers the one way forward its code allows.

export function Choices({ part, onChoose, disabled, animate = false }: { part: ChoicesPart; onChoose: (index: number) => Promise<string | null>; disabled?: boolean; animate?: boolean }) {
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Choices" className="flex flex-col items-stretch gap-2 md:flex-row md:flex-wrap md:items-center">
        {part.options.map((option, index) => (
          <Button
            key={`${option.intent}-${index}`}
            className={animate ? 'animate-choice-in stagger' : undefined}
            style={animate ? ({ '--i': index + 1 } as CSSProperties) : undefined}
            disabled={disabled === true || busy !== null}
            onClick={() => {
              if (option.intent === 'open_library') {
                go({ name: 'cases' });
                return;
              }
              setBusy(index);
              setError(null);
              void onChoose(index).then((message) => {
                setBusy(null);
                if (message !== null) setError(message);
              });
            }}
          >
            {lookup(CHOICES, option.label)}
          </Button>
        ))}
      </div>
      {error !== null ? (
        <p role="alert" className="text-small text-ink">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function ErrorPartView({ part, onRetry }: { part: ErrorPart; onRetry: () => Promise<string | null> }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const sentence = lookup(ERRORS, part.code);
  if (part.code === 'NOT_SET_UP') {
    return (
      <StatusCard
        kind="not_set_up"
        sentence={sentence}
        action={
          <Button size="sm" onClick={() => go({ name: 'settings' })}>
            Open Connections
          </Button>
        }
      />
    );
  }
  const retry =
    part.retryable && part.code !== 'LOCKED' ? (
      <Button
        size="sm"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void onRetry().then((message) => {
            setBusy(false);
            setNote(message);
          });
        }}
      >
        Try again
      </Button>
    ) : undefined;
  return <StatusCard kind="error" sentence={sentence} detail={note ?? undefined} action={retry} />;
}
