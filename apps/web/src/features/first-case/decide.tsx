import { useState } from 'react';

export interface DecideOption {
  id: 'repair' | 'replace' | 'wait' | string;
  label: string;
  valid: boolean;
  invalidReason?: string;
}

// Fixed screen: never generated, contains no Renderer.
export function Decide({ options, onSave, onDraft }: { options: readonly DecideOption[]; onDraft?: () => void; onSave: (choice: { optionId: string; reason: string; checkIn: string; watch: 'pause' | 'keep' | 'stop' }) => void }) {
  const [choice, setChoice] = useState<string | null>(null);
  const [checkIn, setCheckIn] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [watch, setWatch] = useState<'pause' | 'keep' | 'stop'>('keep');

  function save() {
    const errs: string[] = [];
    if (choice === null) errs.push('Choose an option.');
    if (checkIn === '') errs.push('Pick a check-in date.');
    setError(errs);
    if (errs.length > 0) return;
    onSave({ optionId: choice!, reason, checkIn, watch });
    setSaved(true);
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
      <fieldset>
        <legend>Option</legend>
        {options.map((o) => (
          <label key={o.id}>
            <input
              type="radio"
              name="option"
              disabled={!o.valid}
              onChange={() => setChoice(o.id)}
            />
            {o.label}
            {!o.valid && o.invalidReason !== undefined && <em> — {o.label}: {o.invalidReason}.</em>}
          </label>
        ))}
      </fieldset>
      <label>
        Reason <textarea aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <label>
        Check-in date <input type="date" aria-label="Check-in date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
      </label>
      <fieldset>
        <legend>Watch</legend>
        {(['pause', 'keep', 'stop'] as const).map((w) => (
          <label key={w}>
            <input type="radio" name="watch" checked={watch === w} onChange={() => setWatch(w)} /> {w}
          </label>
        ))}
      </fieldset>
      <p>Saving does not send or buy anything.</p>
      {error.map((e) => (
        <p key={e} role="alert">
          {e}
        </p>
      ))}
      <button type="button" onClick={save}>
        Save decision
      </button>
      {onDraft !== undefined ? (
        <button type="button" onClick={onDraft}>
          Create a draft quote request
        </button>
      ) : null}
    </section>
  );
}
