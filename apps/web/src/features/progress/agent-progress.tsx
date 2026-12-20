import { useEffect, useState } from 'react';
import type { Money } from '@lifeos/contracts';
import { displayMoney } from '../../components/ui/amount.js';
import { Masked } from '../../private-display.js';

export interface AgentProgressStep {
  id: string;
  step: string;
  owner: string;
  /** The model the step called, when the record names it. */
  model?: string | null;
  source: string;
  checkedAt: string;
  cost: Money | null;
  status: 'queued' | 'running' | 'done' | 'blocked' | 'unknown';
  blockedReason: string | null;
  safeRead: boolean;
  missingField: string | null;
}

function cleanStep(step: AgentProgressStep): AgentProgressStep {
  // Deliberately pick the allowed fields. Anything else a worker carries —
  // including model scratch work — cannot reach the tree.
  return {
    id: step.id,
    step: step.step,
    owner: step.owner,
    model: step.model ?? null,
    source: step.source,
    checkedAt: step.checkedAt,
    cost: step.cost,
    status: step.status,
    blockedReason: step.blockedReason,
    safeRead: step.safeRead,
    missingField: step.missingField,
  };
}

function StepStatus({
  step,
  onRetry,
  onSupplyMissingField,
}: {
  step: AgentProgressStep;
  onRetry?: ((step: AgentProgressStep) => void) | undefined;
  onSupplyMissingField?: ((step: AgentProgressStep) => void) | undefined;
}) {
  return (
    <>
      {step.status === 'done' ? <p className="m-0">Done</p> : null}
      {step.status === 'running' ? <p className="m-0">Running</p> : null}
      {step.status === 'queued' ? <p className="m-0">Queued</p> : null}
      {step.status === 'unknown' ? <p className="m-0">Result unknown. Checking by reference.</p> : null}
      {step.status === 'blocked' && step.blockedReason !== null ? (
        <p className="m-0">Blocked: {step.blockedReason}</p>
      ) : null}
      {step.status === 'blocked' && step.missingField !== null && onSupplyMissingField !== undefined ? (
        <button
          type="button"
          className="mt-2 rounded-full border border-line px-3 py-1 text-sm font-medium"
          onClick={() => onSupplyMissingField(step)}
        >
          Add the missing field
        </button>
      ) : null}
      {step.status === 'blocked' && step.safeRead && onRetry !== undefined ? (
        <button
          type="button"
          className="mt-2 rounded-full border border-line px-3 py-1 text-sm font-medium"
          onClick={() => onRetry(step)}
        >
          Retry
        </button>
      ) : null}
    </>
  );
}

function ProgressRow({
  rawStep,
  onRetry,
  onSupplyMissingField,
}: {
  rawStep: AgentProgressStep;
  onRetry?: ((step: AgentProgressStep) => void) | undefined;
  onSupplyMissingField?: ((step: AgentProgressStep) => void) | undefined;
}) {
  const step = cleanStep(rawStep);
  return (
    <tr data-testid={`progress-step-${step.id}`} className="border-t border-line">
      {/* A step can be a long endpoint URL: it wraps anywhere inside its column, full text on hover. */}
      <th scope="row" title={step.step} className="max-w-56 min-w-40 whitespace-normal px-4 py-3 text-left align-top font-medium [overflow-wrap:anywhere]">
        {step.step}
      </th>
      <td className="px-4 py-3 align-top whitespace-nowrap">
        {step.owner}
        {step.model !== null ? <span className="block text-ink-2">{step.model}</span> : null}
      </td>
      <td className="px-4 py-3 align-top [overflow-wrap:anywhere]">{step.source}</td>
      <td className="px-4 py-3 align-top whitespace-nowrap">{step.checkedAt}</td>
      <td className="px-4 py-3 align-top whitespace-nowrap">
        {step.cost === null ? 'No cost' : <Masked>{displayMoney(step.cost)}</Masked>}
      </td>
      <td className="min-w-48 px-4 py-3 align-top">
        <StepStatus step={step} onRetry={onRetry} onSupplyMissingField={onSupplyMissingField} />
      </td>
    </tr>
  );
}

function ProgressCard({
  rawStep,
  onRetry,
  onSupplyMissingField,
}: {
  rawStep: AgentProgressStep;
  onRetry?: ((step: AgentProgressStep) => void) | undefined;
  onSupplyMissingField?: ((step: AgentProgressStep) => void) | undefined;
}) {
  const step = cleanStep(rawStep);
  return (
    <article
      data-testid={`progress-card-${step.id}`}
      className="my-3 rounded-2xl border border-line bg-[var(--lo-card)] p-4 shadow-sm"
    >
      <h3>{step.step}</h3>
      <dl>
        <dt>Owner</dt>
        <dd>{step.owner}{step.model !== null ? ` · ${step.model}` : ''}</dd>
        <dt>Source</dt>
        <dd>{step.source}</dd>
        <dt>Checked time</dt>
        <dd>{step.checkedAt}</dd>
        <dt>Cost</dt>
        <dd>{step.cost === null ? 'No cost' : <Masked>{displayMoney(step.cost)}</Masked>}</dd>
      </dl>
      <StepStatus step={step} onRetry={onRetry} onSupplyMissingField={onSupplyMissingField} />
    </article>
  );
}

function usePhoneLayout(): boolean {
  const [phone, setPhone] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches === true,
  );
  useEffect(() => {
    if (typeof window === 'undefined' || window.matchMedia === undefined) return;
    const query = window.matchMedia('(max-width: 767px)');
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return phone;
}

export function AgentProgress({
  steps,
  loading = false,
  error = false,
  onRetry,
  onSupplyMissingField,
  onReload,
}: {
  steps: readonly AgentProgressStep[];
  loading?: boolean;
  error?: boolean;
  onRetry?: (step: AgentProgressStep) => void;
  onSupplyMissingField?: (step: AgentProgressStep) => void;
  onReload?: () => void;
}) {
  const phoneLayout = usePhoneLayout();
  if (loading) {
    return (
      <section aria-labelledby="agent-progress-title">
        <h2 id="agent-progress-title" className="mb-4 text-2xl font-semibold tracking-tight">
          Agent progress
        </h2>
        <p role="status">Loading progress</p>
        <div aria-hidden="true" className="h-12 animate-skeleton rounded-input bg-raised" />
      </section>
    );
  }
  if (error) {
    return (
      <section aria-labelledby="agent-progress-title">
        <h2 id="agent-progress-title" className="mb-4 text-2xl font-semibold tracking-tight">
          Agent progress
        </h2>
        <p role="alert">Could not load progress.</p>
        <button type="button" disabled={onReload === undefined} onClick={onReload}>
          Try again
        </button>
      </section>
    );
  }
  return (
    <section aria-labelledby="agent-progress-title">
      <h2 id="agent-progress-title" className="mb-4 text-2xl font-semibold tracking-tight">
        Agent progress
      </h2>
      {steps.length === 0 ? <p>No work is in progress.</p> : null}
      {steps.length > 0 && phoneLayout ? (
        <div>
          {steps.map((step) => (
            <ProgressCard
              key={step.id}
              rawStep={step}
              onRetry={onRetry}
              onSupplyMissingField={onSupplyMissingField}
            />
          ))}
        </div>
      ) : null}
      {steps.length > 0 && !phoneLayout ? (
        <div className="overflow-x-auto rounded-2xl border border-line bg-[var(--lo-card)] shadow-sm">
          <table className="min-w-full border-collapse">
            <thead>
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-sm font-medium text-[var(--lo-ink-2)]">
                  Step
                </th>
                <th scope="col" className="px-4 py-3 text-left text-sm font-medium text-[var(--lo-ink-2)]">
                  Owner
                </th>
                <th scope="col" className="px-4 py-3 text-left text-sm font-medium text-[var(--lo-ink-2)]">
                  Source
                </th>
                <th scope="col" className="px-4 py-3 text-left text-sm font-medium text-[var(--lo-ink-2)]">
                  Checked time
                </th>
                <th scope="col" className="px-4 py-3 text-left text-sm font-medium text-[var(--lo-ink-2)]">
                  Cost
                </th>
                <th scope="col" className="px-4 py-3 text-left text-sm font-medium text-[var(--lo-ink-2)]">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {steps.map((step) => (
                <ProgressRow
                  key={step.id}
                  rawStep={step}
                  onRetry={onRetry}
                  onSupplyMissingField={onSupplyMissingField}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
