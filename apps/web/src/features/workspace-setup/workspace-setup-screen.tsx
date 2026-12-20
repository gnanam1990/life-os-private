import { useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/button.js';
import { routeHref } from '../../router.js';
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

/** "personal" -> "Personal", "busy_intervals" -> "Busy intervals": stored words as a person reads them. */
export function titleWord(value: string): string {
  const words = value.replace(/_/g, ' ').trim();
  return words.length === 0 ? value : `${words[0]?.toUpperCase() ?? ''}${words.slice(1)}`;
}

const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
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

export type ModelRoute = 'states_only' | 'text_with_preview' | 'local' | 'none';

// 04-UIUX-SPEC Settings: the four routes, in the owner's words.
const ROUTE_CHOICES: readonly { route: ModelRoute; label: string; hint: string }[] = [
  { route: 'local', label: 'Local', hint: 'Text goes only to the model on this device.' },
  { route: 'states_only', label: 'States only', hint: 'Only states (missing, fits, over) go to the model; text stays here.' },
  { route: 'text_with_preview', label: 'Text with preview', hint: 'Text can go to the hosted model after you see it.' },
  { route: 'none', label: 'None', hint: 'No model; fixed views only.' },
];

/** Health never uses a model (04-UIUX-SPEC Settings); every other template starts on Local. */
function routeFixedFor(template: WorkspaceTemplate): ModelRoute | null {
  return template === 'health' ? 'none' : null;
}

export interface WorkspaceCreatePayload {
  name: string;
  template: WorkspaceTemplate;
  modelRoute: ModelRoute;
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
    monitors: [`${titleWord(template)} record freshness`],
    retentionDays: 365,
    participants: ['Owner'],
    connectors: ['Manual file import'],
  };
  if (template === 'office') {
    return {
      ...base,
      monitors: ['Office reimbursement due', 'Office calendar freshness'],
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
    <form onSubmit={submit} className="my-0 w-full">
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
            <option key={item} value={item}>{titleWord(item)}</option>
          ))}
        </select>
      </label>{' '}
      <button type="submit">Prepare proposal</button>
    </form>
  );
}

function GrantList({ grants, decisions, disabled, onDecision }: { grants: readonly ProposedGrant[]; decisions: Record<string, GrantDecision>; disabled: boolean; onDecision: (field: string, decision: GrantDecision) => void }) {
  if (grants.length === 0) return <p className="text-ink-2">No shared fields proposed.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {grants.map((grant) => {
        const decision = decisions[grant.field] ?? 'pending';
        return (
          <li key={grant.field} className="flex flex-col gap-2 border-t border-line pt-3 first:border-t-0 first:pt-0">
            <span>
              Share <strong className="font-medium">{titleWord(grant.field).toLowerCase()}</strong> with {titleWord(grant.targetWorkspace)} to {grant.purpose}, until {DATE_FORMAT.format(new Date(grant.expiresAt))}.
            </span>
            <span className="text-small text-ink-2">{decision === 'pending' ? 'Pending decision' : decision === 'accepted' ? 'Accepted' : 'Refused'}</span>
            <span className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant={decision === 'accepted' ? 'primary' : 'secondary'} disabled={disabled} aria-pressed={decision === 'accepted'} onClick={() => onDecision(grant.field, 'accepted')}>
                Accept
              </Button>
              <Button size="sm" variant={decision === 'refused' ? 'primary' : 'secondary'} disabled={disabled} aria-pressed={decision === 'refused'} onClick={() => onDecision(grant.field, 'refused')}>
                Refuse
              </Button>
            </span>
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
        <p className="text-small text-ink-2">The fields come from the template's fixed list.</p>
        <ul className="flex flex-row flex-wrap gap-2">
          {proposal.schema.map((field) => (
            <li key={field} className="inline-flex h-7 items-center rounded-chip bg-chip px-3 text-small text-ink">
              {titleWord(field)}
            </li>
          ))}
        </ul>
      </DataCard>
      <DataCard title="Proposed monitors">
        <p className="text-small text-ink-2">Each starts off, with no outside calls.</p>
        <ul className="flex flex-col gap-2">
          {proposal.monitors.map((monitor) => (
            <li key={monitor} className="flex items-center justify-between gap-3">
              <span>{monitor}</span>
              <span className="text-small text-ink-2">Off</span>
            </li>
          ))}
        </ul>
      </DataCard>
      <DataCard title="Shared fields">
        <p className="text-small text-ink-2">Nothing is granted by default.</p>
        <GrantList grants={proposal.grants} decisions={decisions} disabled={decisionsDisabled} onDecision={onDecision} />
      </DataCard>
      <DataCard title="Retention, participants and connectors">
        <dl className="m-0 flex flex-col gap-2">
          {[
            // The vault keeps records until the owner deletes them (the workspace stores no expiry).
            ['Retention', 'Until you delete them'],
            ['Participants', proposal.participants.join(', ')],
            ['Connectors', proposal.connectors.join(', ')],
          ].map(([term, value]) => (
            <div key={term} className="flex items-baseline justify-between gap-3">
              <dt className="text-small text-ink-2">{term}</dt>
              <dd className="m-0 text-right">{value}</dd>
            </div>
          ))}
        </dl>
      </DataCard>
    </CardGrid>
  );
}

function RouteChoice({ template, route, disabled, onChange }: { template: WorkspaceTemplate; route: ModelRoute; disabled: boolean; onChange: (route: ModelRoute) => void }) {
  if (routeFixedFor(template) !== null) {
    return (
      <DataCard title="Model route">
        <p className="m-0">None</p>
        <p className="m-0 text-small text-ink-2">Health uses no model. This cannot be changed.</p>
      </DataCard>
    );
  }
  return (
    <DataCard title="Model route">
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0" disabled={disabled}>
        <legend className="sr-only">Model route</legend>
        {ROUTE_CHOICES.map((choice) => (
          <label key={choice.route} className="flex items-start gap-2">
            <input type="radio" name="model-route" value={choice.route} checked={route === choice.route} onChange={() => onChange(choice.route)} />
            <span>
              {choice.label}
              <span className="block text-small text-ink-2">{choice.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
    </DataCard>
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
  const [route, setRoute] = useState<ModelRoute>('local');
  const [createFailed, setCreateFailed] = useState(false);

  const prepare = (): void => {
    setPrepared({ draft, proposal: proposalFor(draft.template) });
    setDecisions({});
    setCreated(false);
    setCreateFailed(false);
  };

  const startAgain = (): void => {
    setDraft({ name: '', template: 'custom' });
    setPrepared(null);
    setDecisions({});
    setRoute('local');
    setCreated(false);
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
        modelRoute: routeFixedFor(prepared.draft.template) ?? route,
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
      <div className="flex w-full max-w-180 flex-col gap-6">
        {created ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="m-0">
              Workspace created. It is empty. Nothing is shared.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" asChild>
                <a href={routeHref({ name: 'new' })}>Start a conversation</a>
              </Button>
              <Button onClick={startAgain}>Set up another workspace</Button>
            </div>
          </div>
        ) : null}
        {/* Once created, the form is done: only the confirmation stays, so nothing invites a second create. */}
        {!created ? <SetupForm intro={intro} draft={draft} onChange={setDraft} onPrepare={prepare} /> : null}
        {proposal !== null && !created ? <ProposalView proposal={proposal} decisions={decisions} decisionsDisabled={draftChanged} onDecision={decide} /> : null}
        {prepared !== null && !created ? <RouteChoice template={prepared.draft.template} route={route} disabled={false} onChange={setRoute} /> : null}
        {prepared !== null && !created ? (
          <div className="flex flex-col items-start gap-3">
            {proposal !== null && draftChanged ? <p className="m-0 text-ink-2">The name or template changed. Prepare the proposal again before creating the workspace.</p> : null}
            {proposal !== null && !draftChanged && undecidedGrants ? <p className="m-0 text-ink-2">Accept or refuse each proposed grant before creating the workspace.</p> : null}
            <Button variant="primary" disabled={prepared.draft.name.trim().length === 0 || undecidedGrants || draftChanged} onClick={() => void create()}>
              Create workspace
            </Button>
          </div>
        ) : null}
      </div>
    </WorkspaceScreenFrame>
  );
}
