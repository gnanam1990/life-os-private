import { useState } from 'react';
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

// Fixed screen: never generated, contains no Renderer.
export function Decide({ options, onSave, onDraft, hasWatch = true }: { options: readonly DecideOption[]; onDraft?: () => void; /** False when the case has no active watch: there is nothing to pause, keep or stop. */ hasWatch?: boolean; onSave: (choice: { optionId: string; reason: string; checkIn: string; watch: 'pause' | 'keep' | 'stop' }) => void }) {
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
            {optionLine(o)}
          </label>
        ))}
      </fieldset>
      <label>
        Reason <textarea aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <label>
        Check-in date <input type="date" aria-label="Check-in date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
      </label>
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
      {error.map((e) => (
        <p key={e} role="alert">
          {e}
        </p>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={save}>
          Save decision
        </Button>
        {onDraft !== undefined ? <Button onClick={onDraft}>Create a draft quote request</Button> : null}
      </div>
    </section>
  );
}
