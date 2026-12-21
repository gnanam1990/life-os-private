import { useId, useState } from 'react';
import { Button } from '../../components/ui/button.js';

const WATCH_WORDS = { pause: 'Pause the watch', keep: 'Keep the watch', stop: 'Stop the watch' } as const;

export interface DecideOption {
  id: 'repair' | 'replace' | 'wait' | string;
  label: string;
  valid: boolean;
  invalidReason?: string;
}

/**
 * The words of one option: its name, and for an option that cannot be chosen, the name and
 * its reason as one line ("Replace: the delivery cost is missing."). The name is said once.
 */
export function optionLine(o: DecideOption): string {
  if (o.valid || o.invalidReason === undefined) return o.label;
  const reason = o.invalidReason.trim().replace(/\.$/, '');
  return `${o.label}: ${reason}.`;
}

export interface DecideChoice {
  optionId: string;
  reason: string;
  checkIn: string;
  watch: 'pause' | 'keep' | 'stop';
}

/** `false` (or a promise of it) means the save was refused: the form stays, with every input. */
type SaveResult = void | boolean | Promise<void | boolean>;

interface FieldErrors {
  choice?: string;
  reason?: string;
  checkIn?: string;
}

function validate(choice: string | null, reason: string, checkIn: string): FieldErrors {
  return {
    ...(choice === null ? { choice: 'Choose an option.' } : {}),
    ...(reason.trim() === '' ? { reason: 'Write a reason.' } : {}),
    ...(checkIn === '' ? { checkIn: 'Pick a check-in date.' } : {}),
  };
}

function Required() {
  return <span className="text-small text-ink-2">(required)</span>;
}

function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (message === undefined) return null;
  return (
    <p id={id} role="alert">
      {message}
    </p>
  );
}

// Fixed screen: never generated, contains no Renderer.
export function Decide({ options, onSave, onDraft, hasWatch = true, serverError = null }: { options: readonly DecideOption[]; onDraft?: () => void; /** False when the case has no active watch: there is nothing to pause, keep or stop. */ hasWatch?: boolean; onSave: (choice: DecideChoice) => SaveResult; /** The server's refusal, shown inline; the inputs stay as typed. */ serverError?: string | null }) {
  const [choice, setChoice] = useState<string | null>(null);
  const [checkIn, setCheckIn] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [watch, setWatch] = useState<'pause' | 'keep' | 'stop'>('keep');
  const ids = { legend: useId(), choice: useId(), reason: useId(), checkIn: useId(), server: useId() };

  function save() {
    const errs = validate(choice, reason, checkIn);
    setErrors(errs);
    if (Object.keys(errs).length > 0 || choice === null) return;
    const result = onSave({ optionId: choice, reason: reason.trim(), checkIn, watch });
    if (!(result instanceof Promise)) {
      if (result !== false) setSaved(true);
      return;
    }
    setSaving(true);
    void result.then(
      (ok) => {
        setSaving(false);
        if (ok !== false) setSaved(true);
      },
      () => setSaving(false),
    );
  }

  if (saved) {
    return (
      <section>
        <h1>Decide</h1>
        <p>Decision saved. Nothing was sent or bought.</p>
      </section>
    );
  }

  return (
    <section>
      <h1>Decide</h1>
      <fieldset role="radiogroup" aria-labelledby={ids.legend} aria-required="true" aria-invalid={errors.choice !== undefined ? 'true' : undefined} aria-describedby={errors.choice !== undefined ? ids.choice : undefined}>
        <legend id={ids.legend}>
          <span>Option</span> <Required />
        </legend>
        {options.map((o) => (
          <label key={o.id}>
            <input
              type="radio"
              name="option"
              disabled={!o.valid}
              checked={choice === o.id}
              onChange={() => setChoice(o.id)}
            />
            {optionLine(o)}
          </label>
        ))}
      </fieldset>
      <FieldError id={ids.choice} message={errors.choice} />
      <label>
        Reason <Required />{' '}
        <textarea aria-label="Reason" aria-required="true" aria-invalid={errors.reason !== undefined ? 'true' : undefined} aria-describedby={errors.reason !== undefined ? ids.reason : undefined} value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <FieldError id={ids.reason} message={errors.reason} />
      <label>
        Check-in date <Required />{' '}
        <input type="date" aria-label="Check-in date" aria-required="true" aria-invalid={errors.checkIn !== undefined ? 'true' : undefined} aria-describedby={errors.checkIn !== undefined ? ids.checkIn : undefined} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
      </label>
      <FieldError id={ids.checkIn} message={errors.checkIn} />
      {hasWatch ? (
      <fieldset>
        <legend>Watch</legend>
        {(['pause', 'keep', 'stop'] as const).map((w) => (
          <label key={w}>
            <input type="radio" name="watch" checked={watch === w} onChange={() => setWatch(w)} /> {WATCH_WORDS[w]}
          </label>
        ))}
      </fieldset>
      ) : null}
      <p>Saving does not send or buy anything.</p>
      <FieldError id={ids.server} message={serverError ?? undefined} />
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={save} disabled={saving} aria-describedby={serverError !== null ? ids.server : undefined}>
          Save decision
        </Button>
        {onDraft !== undefined ? <Button onClick={onDraft}>Create a draft quote request</Button> : null}
      </div>
    </section>
  );
}
