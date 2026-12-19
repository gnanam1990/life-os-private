import { useState, type FormEvent } from 'react';
import { CardGrid, DataCard, WorkspaceScreenFrame, type ScreenStateProps } from './screen-state.js';

const TEMPLATES = [
  'personal',
  'shopping',
  'subscriptions',
  'finance',
  'family',
  'home',
  'office',
  'startup',
  'industry',
  'trading',
  'travel',
  'property',
  'vehicles',
  'health',
  'education',
  'events',
  'developer',
  'custom',
] as const;

type WorkspaceTemplate = (typeof TEMPLATES)[number];
type GrantDecision = 'pending' | 'accepted' | 'refused';

interface ProposedGrant {
  field: string;
  targetWorkspace: string;
  purpose: string;
  expiresAt: string;
}

interface WorkspaceProposal {
  schema: readonly string[];
  monitors: readonly string[];
  grants: readonly ProposedGrant[];
  retentionDays: number;
  participants: readonly string[];
  connectors: readonly string[];
}

export interface WorkspaceCreatePayload {
  name: string;
  template: WorkspaceTemplate;
  schema: readonly string[];
  monitors: readonly { name: string; enabled: boolean; outsideCalls: boolean }[];
  retentionDays: number;
  grants: readonly (ProposedGrant & { accepted: boolean })[];
}

export interface WorkspaceSetupScreenProps extends ScreenStateProps {
  onCreate: (payload: WorkspaceCreatePayload) => Promise<void> | void;
}

function oneYearFromNowIso(): string {
  const expiry = new Date();
  expiry.setUTCFullYear(expiry.getUTCFullYear() + 1);
  return expiry.toISOString();
}

function proposalFor(template: WorkspaceTemplate): WorkspaceProposal {
  const grantExpiry = oneYearFromNowIso();
  const base = {
    schema: ['assets', 'people', 'budget', 'due dates', 'documents'],
    monitors: [`${template} record freshness`],
    retentionDays: 365,
    participants: ['Owner'],
    connectors: ['Manual file import'],
  };
  if (template === 'office') {
    return {
      ...base,
      monitors: ['office reimbursement due', 'office calendar freshness'],
      grants: [
        { field: 'busy_intervals', targetWorkspace: 'family', purpose: 'plan around work commitments', expiresAt: grantExpiry },
        { field: 'reimbursement_state', targetWorkspace: 'finance', purpose: 'match a posted repayment', expiresAt: grantExpiry },
      ],
    };
  }
  return {
    ...base,
    grants: [],
  };
}

interface SetupDraft {
  name: string;
  template: WorkspaceTemplate;
}

function isTemplate(value: string): value is WorkspaceTemplate {
  return (TEMPLATES as readonly string[]).includes(value);
}

/** A controlled form: what the owner sees is always what a proposal is prepared from. */
function SetupForm({ intro, draft, onChange, onPrepare }: { intro: string; draft: SetupDraft; onChange: (draft: SetupDraft) => void; onPrepare: () => void }) {
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onPrepare();
  };
  return (
    <form onSubmit={submit}>
      <p>{intro}</p>
      <label>
        Workspace name{' '}
        <input name="workspaceName" value={draft.name} required onChange={(event) => onChange({ ...draft, name: event.target.value })} />
      </label>{' '}
      <label>
        Closest template{' '}
        <select
          name="template"
          value={draft.template}
          onChange={(event) => {
            if (isTemplate(event.target.value)) onChange({ ...draft, template: event.target.value });
          }}
        >
          {TEMPLATES.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </label>{' '}
      <button type="submit">Prepare proposal</button>
    </form>
  );
}

function GrantList({ grants, decisions, disabled, onDecision }: { grants: readonly ProposedGrant[]; decisions: Record<string, GrantDecision>; disabled: boolean; onDecision: (field: string, decision: GrantDecision) => void }) {
  if (grants.length === 0) return <p>No shared fields proposed.</p>;
  return (
    <ul>
      {grants.map((grant) => {
        const decision = decisions[grant.field] ?? 'pending';
        return (
          <li key={grant.field}>
            Share {grant.field} with {grant.targetWorkspace} for {grant.purpose} until {grant.expiresAt}.{' '}
            <strong>{decision === 'pending' ? 'Pending decision' : decision === 'accepted' ? 'Accepted' : 'Refused'}</strong>{' '}
            <button type="button" disabled={disabled} onClick={() => onDecision(grant.field, 'accepted')}>Accept</button>{' '}
            <button type="button" disabled={disabled} onClick={() => onDecision(grant.field, 'refused')}>Refuse</button>
          </li>
        );
      })}
    </ul>
  );
}

function ProposalView({ proposal, decisions, decisionsDisabled, onDecision }: { proposal: WorkspaceProposal; decisions: Record<string, GrantDecision>; decisionsDisabled: boolean; onDecision: (field: string, decision: GrantDecision) => void }) {
  return (
    <CardGrid>
      <DataCard title="Proposed schema">
        <p>This wording is the template's own. The fields come from a fixed list.</p>
        <ul>{proposal.schema.map((field) => <li key={field}>{field}</li>)}</ul>
      </DataCard>
      <DataCard title="Proposed monitors">
        <ul>{proposal.monitors.map((monitor) => <li key={monitor}>{monitor}: off; outside calls off</li>)}</ul>
      </DataCard>
      <DataCard title="Shared fields">
        <p>Nothing is granted by default.</p>
        <GrantList grants={proposal.grants} decisions={decisions} disabled={decisionsDisabled} onDecision={onDecision} />
      </DataCard>
      <DataCard title="Retention, participants and connectors">
        <p>Retention: {proposal.retentionDays} days</p>
        <p>Participants: {proposal.participants.join(', ')}</p>
        <p>Connectors: {proposal.connectors.join(', ')}</p>
      </DataCard>
    </CardGrid>
  );
}

export function WorkspaceSetupScreen({
  onCreate,
  status = 'success',
  emptyText = 'Name the workspace and pick the closest template.',
  errorText = 'Could not create the workspace. Nothing was changed.',
  loadingText = 'Preparing the proposal…',
  onRetry,
}: WorkspaceSetupScreenProps) {
  const [draft, setDraft] = useState<SetupDraft>({ name: '', template: 'custom' });
  // The proposal remembers the name and template it was prepared from.
  const [prepared, setPrepared] = useState<{ draft: SetupDraft; proposal: WorkspaceProposal } | null>(null);
  const [decisions, setDecisions] = useState<Record<string, GrantDecision>>({});
  const [created, setCreated] = useState(false);
  const [createFailed, setCreateFailed] = useState(false);

  const prepare = (): void => {
    setPrepared({ draft, proposal: proposalFor(draft.template) });
    setDecisions({});
    setCreated(false);
    setCreateFailed(false);
  };

  const decide = (field: string, decision: GrantDecision): void => {
    setDecisions((current) => ({ ...current, [field]: decision }));
  };

  const create = async (): Promise<void> => {
    if (prepared === null) return;
    const { proposal } = prepared;
    try {
      await onCreate({
        name: prepared.draft.name,
        template: prepared.draft.template,
        schema: proposal.schema,
        monitors: proposal.monitors.map((monitor) => ({ name: monitor, enabled: false, outsideCalls: false })),
        retentionDays: proposal.retentionDays,
        grants: proposal.grants.map((grant) => ({ ...grant, accepted: decisions[grant.field] === 'accepted' })),
      });
      setCreated(true);
    } catch {
      setCreateFailed(true);
    }
  };

  // An empty screen still offers the starting form; only the proposal is absent.
  const frameStatus = createFailed ? 'error' : status === 'empty' ? 'success' : status;
  // A local create failure is retried here: the proposal and grant decisions are kept.
  const retry = createFailed ? () => setCreateFailed(false) : onRetry;
  const proposal = prepared?.proposal ?? null;
  const draftChanged = prepared !== null && (prepared.draft.name !== draft.name || prepared.draft.template !== draft.template);
  const undecidedGrants = proposal?.grants.some((grant) => (decisions[grant.field] ?? 'pending') === 'pending') ?? false;
  const intro = status === 'empty' ? emptyText : 'Name the workspace and pick the closest template.';
  return (
    <WorkspaceScreenFrame title="Workspace setup" status={frameStatus} emptyText={emptyText} errorText={errorText} loadingText={loadingText} {...(retry !== undefined ? { onRetry: retry } : {})}>
      {created ? <p>Workspace created. It is empty. Nothing is shared.</p> : null}
      <SetupForm intro={intro} draft={draft} onChange={setDraft} onPrepare={prepare} />
      {proposal !== null ? <ProposalView proposal={proposal} decisions={decisions} decisionsDisabled={created || draftChanged} onDecision={decide} /> : null}
      {proposal !== null && !created && draftChanged ? <p>The name or template changed. Prepare the proposal again before creating the workspace.</p> : null}
      {proposal !== null && !created && !draftChanged && undecidedGrants ? <p>Accept or refuse each proposed grant before creating the workspace.</p> : null}
      {prepared !== null && !created ? (
        <button type="button" disabled={prepared.draft.name.trim().length === 0 || undecidedGrants || draftChanged} onClick={() => void create()}>
          Create workspace
        </button>
      ) : null}
    </WorkspaceScreenFrame>
  );
}
