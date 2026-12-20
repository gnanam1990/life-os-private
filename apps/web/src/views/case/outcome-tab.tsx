import type { FormEvent } from 'react';
import { apiPost, withRevision } from '../../api.js';
import { routeHref } from '../../router.js';
import { todayIso, type CaseTabProps } from './case-data.js';
import { formText, useWrite } from './use-write.js';

export const OUTCOME_KINDS = ['Verified', 'Owner-reported', 'Unknown'] as const;

/** "Verified: the washer works" back to its kind, for the Decisions screen. */
export function outcomeKind(outcome: string | null): (typeof OUTCOME_KINDS)[number] | null {
  if (outcome === null) return null;
  return OUTCOME_KINDS.find((k) => outcome === k || outcome.startsWith(`${k}: `)) ?? null;
}

export function OutcomeTab({ transport, data, reload }: CaseTabProps) {
  const { busy, error, run } = useWrite(reload);
  const decision = data.decision;
  if (decision === null) {
    return (
      <p role="status">
        No decision yet. <a href={routeHref({ name: 'case', id: data.case.id, tab: 'decide' })}>Decide first</a>.
      </p>
    );
  }
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const kind = formText(form, 'kind');
    const note = formText(form, 'note');
    const outcome = note.length > 0 ? `${kind}: ${note}` : kind;
    void run(() => apiPost(transport, withRevision(`/v1/cases/${data.case.id}/outcome`, decision.revision), { outcome, outcomeDate: todayIso() }));
  };
  return (
    <section aria-label="Outcome">
      <h1>Outcome</h1>
      {decision.outcome !== null ? (
        <p>
          Recorded on {decision.outcomeDate}: {decision.outcome.replace(/[.!?]+$/, '')}. The case is closed.
        </p>
      ) : (
        <p>What happened after you chose {decision.choice}?</p>
      )}
      <form aria-label="Record the outcome" onSubmit={submit}>
        <label>
          How do you know{' '}
          <select name="kind" defaultValue="Owner-reported">
            {OUTCOME_KINDS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <label>
          What happened <textarea name="note" />
        </label>
        <button type="submit" disabled={busy}>
          {decision.outcome !== null ? 'Correct the outcome' : 'Save the outcome'}
        </button>
        {error !== null ? <p role="alert">{error}</p> : null}
      </form>
    </section>
  );
}
