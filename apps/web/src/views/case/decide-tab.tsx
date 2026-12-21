import { useState } from 'react';
import { Decide, type DecideChoice, type DecideOption } from '../../features/first-case/decide.js';
import { ConnectedDraftStudio } from '../../features/drafts/connected-studio.js';
import { apiPatch, apiPost, describeFailure, withRevision } from '../../api.js';
import { routeHref } from '../../router.js';
import { shortDate } from '../../chat/format.js';
import { CALCULATED_TEMPLATES, engineInputFor, optionWord, type CasePayload, type CaseTabProps } from './case-data.js';
import { scenariosFor } from './judgement-tabs.js';
import { quoteRequestSource } from '../../features/drafts/quote-request.js';

export function decideOptions(data: CasePayload): DecideOption[] {
  const scenarios = CALCULATED_TEMPLATES.has(data.case.template) ? scenariosFor(data, engineInputFor(data)) : [];
  const seen = new Set<string>();
  const options: DecideOption[] = [];
  for (const s of scenarios) {
    if (seen.has(s.optionId) || s.optionId === 'wait') continue;
    seen.add(s.optionId);
    // An option can be chosen once its own cost is known and current. A missing budget leaves
    // only what it would leave unknown, which does not withdraw it.
    const invalid = s.state === 'stale' || (s.state === 'incomplete' && s.cost === null);
    options.push({ id: s.optionId, label: optionWord(s.optionId), valid: !invalid, ...(invalid ? { invalidReason: `its figures are ${s.state}` } : {}) });
  }
  options.push({ id: 'wait', label: optionWord('wait'), valid: true });
  return options;
}

function Decided({ transport, data }: CaseTabProps) {
  const [drafting, setDrafting] = useState(false);
  const decision = data.decision;
  if (decision === null) return null;
  return (
    <section aria-label="Decision">
      <h1>Decide</h1>
      <p>
        You chose <strong>{optionWord(decision.choice)}</strong> on {shortDate(decision.decidedAt)}. Check in on {shortDate(decision.checkInDate)}.
      </p>
      {decision.reason.length > 0 ? <p>Reason: {decision.reason}</p> : null}
      <p>Nothing was sent or bought.</p>
      <p>
        <a href={routeHref({ name: 'case', id: data.case.id, tab: 'outcome' })}>Record the outcome</a>
      </p>
      <button type="button" aria-expanded={drafting} onClick={() => setDrafting((d) => !d)}>
        Create a draft quote request
      </button>
      {drafting ? <ConnectedDraftStudio transport={transport} caseId={data.case.id} workspaceRoute={data.workspaceRoute ?? undefined} initialPurpose="quote_request" initialSourceText={quoteRequestSource(data.case.objective, data.quote?.includes ?? [])} /> : null}
    </section>
  );
}

export function DecideTab(props: CaseTabProps) {
  const { transport, data, reload } = props;
  // A refused save keeps the form mounted, with every input as typed, and shows the refusal
  // inline beside its Save button. `error` is only for the watch change after a saved decision.
  const [saveError, setSaveError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drafting, setDrafting] = useState(false);
  if (data.decision !== null) return <Decided {...props} />;

  const save = async (choice: DecideChoice): Promise<boolean> => {
    setSaveError(null);
    setError(null);
    const res = await apiPost(transport, `/v1/cases/${data.case.id}/decision`, { choice: choice.optionId, reason: choice.reason, checkInDate: choice.checkIn, isException: false });
    if (!res.ok) {
      setSaveError(`The decision was not saved. ${describeFailure(res)}`);
      return false;
    }
    if (choice.watch !== 'keep') {
      const state = choice.watch === 'pause' ? 'paused' : 'stopped';
      for (const w of data.watches.filter((x) => x.state === 'active')) {
        const changed = await apiPatch(transport, withRevision(`/v1/watches/${w.id}`, w.revision), { state });
        if (!changed.ok) setError(`The decision is saved, but the watch on ${w.subject.modelNumber} did not change. ${describeFailure(changed)}`);
      }
    }
    reload();
    return true;
  };
  return (
    <div className="lo-case-tab">
      {error !== null ? <p role="alert">{error}</p> : null}
      <Decide options={decideOptions(data)} hasWatch={data.watches.some((w) => w.state === 'active')} onSave={save} serverError={saveError} onDraft={() => setDrafting(true)} />
      {drafting ? <ConnectedDraftStudio transport={transport} caseId={data.case.id} workspaceRoute={data.workspaceRoute ?? undefined} initialPurpose="quote_request" initialSourceText={quoteRequestSource(data.case.objective, data.quote?.includes ?? [])} /> : null}
    </div>
  );
}
