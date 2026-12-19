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

function SetupForm({ name, template, onPrepare }: { name: string; template: WorkspaceTemplate; onPrepare: (name: string, template: WorkspaceTemplate) => void }) {
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onPrepare(String(data.get('workspaceName') ?? ''), String(data.get('template') ?? 'custom') as WorkspaceTemplate);
  };
  return (
    <form onSubmit={submit}>
      <p>Name the workspace and pick the closest template.</p>
      <label>
        Workspace name <input name="workspaceName" defaultValue={name} required />
      </label>{' '}
      <label>
        Closest template{' '}
        <select name="template" defaultValue={template}>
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
  const [name, setName] = useState('');
  const [template, setTemplate] = useState<WorkspaceTemplate>('custom');
  const [proposal, setProposal] = useState<WorkspaceProposal | null>(null);
  const [decisions, setDecisions] = useState<Record<string, GrantDecision>>({});
  const [created, setCreated] = useState(false);
  const [createFailed, setCreateFailed] = useState(false);

  const prepare = (nextName: string, nextTemplate: WorkspaceTemplate): void => {
    setName(nextName);
    setTemplate(nextTemplate);
    setProposal(proposalFor(nextTemplate));
    setDecisions({});
    setCreated(false);
    setCreateFailed(false);
  };

  const decide = (field: string, decision: GrantDecision): void => {
    setDecisions((current) => ({ ...current, [field]: decision }));
  };

  const create = async (): Promise<void> => {
    if (proposal === null) return;
    try {
      await onCreate({
        name,
        template,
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

  const effectiveStatus = createFailed ? 'error' : status;
  const undecidedGrants = proposal?.grants.some((grant) => (decisions[grant.field] ?? 'pending') === 'pending') ?? false;
  return (
    <WorkspaceScreenFrame title="Workspace setup" status={effectiveStatus} emptyText={emptyText} errorText={errorText} loadingText={loadingText} {...(onRetry !== undefined ? { onRetry } : {})}>
      {created ? <p>Workspace created. It is empty. Nothing is shared.</p> : null}
      <SetupForm name={name} template={template} onPrepare={prepare} />
      {proposal !== null ? <ProposalView proposal={proposal} decisions={decisions} decisionsDisabled={created} onDecision={decide} /> : null}
      {proposal !== null && !created && undecidedGrants ? <p>Accept or refuse each proposed grant before creating the workspace.</p> : null}
      {proposal !== null && !created ? (
        <button type="button" disabled={name.trim().length === 0 || undecidedGrants} onClick={() => void create()}>
          Create workspace
        </button>
      ) : null}
    </WorkspaceScreenFrame>
  );
}
