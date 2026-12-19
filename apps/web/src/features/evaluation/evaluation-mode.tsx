import { useState, type FormEvent, type ReactNode } from 'react';
import type { Transport } from '../../transport.js';
import { unwrapData } from '../../views/envelope.js';

export type EvaluationPredictionStatus = 'sealed' | 'skipped' | 'late' | 'leaked';

export interface EvaluationPrediction {
  status: EvaluationPredictionStatus;
  revealedBeforeChoice?: boolean;
}

export interface EvaluationOption {
  id: string;
  label: string;
  valid: boolean;
  invalidReason?: string;
}

function predictionNotice(prediction: EvaluationPrediction | null): string {
  if (prediction?.revealedBeforeChoice === true) return 'No credit: the prediction was shown before your choice.';
  if (prediction === null) return 'Not scored: skipped.';
  switch (prediction.status) {
    case 'sealed':
      return 'A prediction is sealed. Choose first. The opinions appear after your first choice.';
    case 'skipped':
      return 'Not scored: skipped.';
    case 'late':
      return 'Not scored: late.';
    case 'leaked':
      return 'Not scored: leaked.';
  }
}

function FirstChoiceForm({
  options,
  saving,
  saved,
  onSave,
}: {
  options: readonly EvaluationOption[];
  saving: boolean;
  saved: boolean;
  onSave: (choice: string) => void;
}) {
  const [choice, setChoice] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (choice === null) {
      setValidationError('Choose an option.');
      return;
    }
    setValidationError(null);
    onSave(choice);
  }

  if (options.length === 0) return <p>No option is ready. Add a quote or an offer first.</p>;
  if (saved) return <p>First choice saved.</p>;

  return (
    <form onSubmit={submit} className="grid gap-3">
      <fieldset className="grid gap-2">
        <legend className="font-medium">First choice</legend>
        {options.map((option) => (
          <label key={option.id} className="flex items-center gap-2">
            <input type="radio" name="first-choice" disabled={!option.valid || saving} checked={choice === option.id} onChange={() => setChoice(option.id)} />
            <span>{option.label}</span>
            {!option.valid && option.invalidReason !== undefined ? <em> — {option.invalidReason}</em> : null}
          </label>
        ))}
      </fieldset>
      {validationError !== null ? <p role="alert">{validationError}</p> : null}
      <div><button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save first choice'}</button></div>
    </form>
  );
}

function OpinionsGate({ saved, prediction, opinions }: { saved: boolean; prediction: EvaluationPrediction | null; opinions: ReactNode }) {
  if (!saved) return <p>Opinions are closed until your first choice is saved.</p>;
  return (
    <section aria-label="Opinions" className="rounded-xl bg-black/[0.03] p-4">
      {prediction?.status === 'sealed' ? <p>Prediction revealed.</p> : null}
      {opinions}
    </section>
  );
}

export function EvaluationMode({
  transport,
  episodeId,
  options,
  prediction,
  opinions,
}: {
  transport: Transport;
  episodeId: string;
  options: readonly EvaluationOption[];
  prediction: EvaluationPrediction | null;
  opinions: ReactNode;
}) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const notice = predictionNotice(prediction);

  async function saveFirstChoice(firstChoice: string): Promise<void> {
    setSaving(true);
    setSaveError(null);
    const res = await transport.post(`/v1/decisions/${episodeId}/first-choice`, { firstChoice });
    if (!res.ok || unwrapData(res.value) === null) {
      setSaveError('Could not save the first choice. Try again.');
      setSaving(false);
      return;
    }
    setSaved(true);
    setSaving(false);
  }

  return (
    <section aria-label="Evaluation mode" className="grid max-w-3xl gap-4 rounded-2xl border border-black/5 bg-[var(--lo-card)] p-4 shadow-sm">
      <h1 className="text-2xl font-semibold tracking-tight">Evaluation mode</h1>
      <p>{notice}</p>
      {saveError !== null ? <p role="alert">{saveError}</p> : null}
      <section aria-label="Decide" className="rounded-xl bg-black/[0.03] p-4">
        <h2 className="text-lg font-semibold">Decide</h2>
        <FirstChoiceForm options={options} saving={saving} saved={saved} onSave={(choice) => void saveFirstChoice(choice)} />
      </section>
      <OpinionsGate saved={saved} prediction={prediction} opinions={opinions} />
    </section>
  );
}
