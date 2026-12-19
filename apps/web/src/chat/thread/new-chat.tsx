import { useMemo, useRef, useState } from 'react';
import { ArrowRightIcon, PlugsConnectedIcon } from '@phosphor-icons/react';
import type { Workspace } from '@lifeos/contracts';
import { Button } from '../../components/ui/button.js';
import { MutedPanel } from '../../components/ui/card.js';
import { Masked } from '../../components/ui/masked.js';
import { cn } from '../../components/ui/cn.js';
import { SummaryCard } from '../../components/ui/card-templates.js';
import { apiGet } from '../../api.js';
import { go } from '../../router.js';
import type { Transport } from '../../transport.js';
import { useLoad } from '../../use-load.js';
import { CaseStateChip } from '../cards/case-state.js';
import { MarketCurrencyForm, useMarketAndCurrency } from '../cards/market-currency-form.js';
import { Composer, type ComposerHandle } from '../composer/composer.js';
import { leaveFirstMessage, type FirstMessage } from '../handoff.js';
import { longDate, relativeTime } from '../format.js';

// A new conversation (CHAT-UI 1.7): no greeting. Today's fixed cards, then the composer under
// them, then up to three suggestions that only fill the box. Every card shows stored records only.

interface CaseRow {
  id: string;
  workspaceId: string;
  state: 'open' | 'waiting' | 'watching' | 'done';
  objective: string;
  updatedAt: string;
}

const NEXT: Record<CaseRow['state'], string> = {
  open: 'Compare and decide',
  waiting: 'Record the outcome on the check-in date',
  watching: 'Decide when the watch reports',
  done: 'Closed',
};

const SUGGESTIONS = [
  { label: 'Open a case from an invoice', fill: 'Open a case from this invoice', pick: true },
  { label: 'Compare prices for a model number', fill: 'Compare prices for model number ', pick: false },
  { label: 'Check a renewal', fill: 'Check the renewal for ', pick: false },
] as const;

function TodayBlock({ transport, workspaces }: { transport: Transport; workspaces: readonly Workspace[] }) {
  const cases = useLoad(
    () =>
      apiGet<{ cases: CaseRow[] }>(
        transport,
        '/v1/cases',
        (d) => typeof d === 'object' && d !== null && Array.isArray((d as { cases?: unknown }).cases),
      ),
    'today',
  );
  const names = useMemo(() => new Map(workspaces.map((w) => [w.id, w.name])), [workspaces]);
  if (cases.state === 'loading') return <p className="text-body text-ink-2">Loading</p>;
  if (cases.state === 'error')
    return (
      <p role="alert" className="text-body text-ink">
        Could not load Today.
      </p>
    );
  const all = cases.data.cases;
  const open = all.filter((c) => c.state === 'open').slice(0, 3);
  const count = (s: CaseRow['state']) => all.filter((c) => c.state === s).length;
  if (all.length === 0) return <p className="text-body text-ink-2">No open decisions. Add one.</p>;
  return (
    <div className="flex flex-col gap-3">
      {open.map((c) => (
        <SummaryCard
          key={c.id}
          eyebrow={names.get(c.workspaceId) ?? 'No workspace'}
          title={<Masked>{c.objective}</Masked>}
          meta={[
            { label: 'State', value: <CaseStateChip state={c.state} /> },
            { label: 'Next', value: NEXT[c.state] },
            { label: 'Last changed', value: relativeTime(c.updatedAt) },
          ]}
          action={
            <Button
              size="sm"
              onClick={() => go({ name: 'case', id: c.id, tab: 'compare' })}
              icon={<ArrowRightIcon aria-hidden="true" />}
            >
              Open
            </Button>
          }
        />
      ))}
      {open.length === 0 ? <p className="text-body text-ink-2">No open decisions. Add one.</p> : null}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Other cases">
        {(['waiting', 'watching', 'done'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => go({ name: 'cases' })}
            className="inline-flex h-9 items-center gap-2 rounded-pill border border-line bg-card px-3 text-small text-ink transition-colors duration-(--lo-dur-2) hover:bg-raised"
          >
            {s === 'waiting' ? 'Waiting' : s === 'watching' ? 'Watching' : 'Done'}
            <span className="figures text-ink-2">{count(s)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export interface NewChatProps {
  transport: Transport;
  workspaces: readonly Workspace[];
  workspacesLoaded: boolean;
  create(workspaceId: string): Promise<{ ok: true; thread: { id: string } } | { ok: false; message: string }>;
  disabledReason: string | null;
}

export function NewChat({ transport, workspaces, workspacesLoaded, create, disabledReason }: NewChatProps) {
  const composer = useRef<ComposerHandle | null>(null);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const connections = useLoad(
    () => apiGet<Record<string, boolean>>(transport, '/v1/connections'),
    'connections',
  );
  // First run: a case needs a market and a currency, so they are asked before the first message.
  const setup = useMarketAndCurrency(transport);
  const needsSetup = setup.ready === false;
  const workspace = workspaces.find((w) => w.id === workspaceId) ?? workspaces[0] ?? null;
  const noWorkspace = workspacesLoaded && workspaces.length === 0;
  const nothingConnected =
    connections.state === 'ready' &&
    typeof connections.data === 'object' &&
    connections.data !== null &&
    Object.values(connections.data).every((v) => v !== true);
  const now = useMemo(() => new Date().toISOString(), []);

  const send = async (input: FirstMessage): Promise<boolean> => {
    if (workspace === null) return false;
    setError(null);
    const made = await create(workspace.id);
    if (!made.ok) {
      setError(`The conversation was not started. ${made.message}`);
      return false;
    }
    leaveFirstMessage(made.thread.id, input);
    window.location.hash = `#/t/${made.thread.id}`;
    return true;
  };

  return (
    // Its own scroller with a reserved gutter: the column keeps its centre when a long list brings the scrollbar in.
    <div data-testid="new-chat-scroller" className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
      <div className="mx-auto flex w-full max-w-180 flex-col gap-8 px-4 pt-[12vh] pb-12 md:px-6">
        <section aria-labelledby="today-heading" className="flex flex-col gap-4">
          <h1 id="today-heading" className="text-title text-ink">
            Today <span className="text-ink-3">{longDate(now)}</span>
          </h1>
          <TodayBlock transport={transport} workspaces={workspaces} />
        </section>
        {/* Held invisible until the settings read settles, so the first-run form never pushes the composer down after it shows. */}
        <div className={cn('flex flex-col gap-3', !setup.settled && 'invisible')}>
          {needsSetup ? (
            <MarketCurrencyForm layout="first-run" transport={transport} onSaved={setup.reload} />
          ) : null}
          <Composer
            ref={composer}
            transport={transport}
            workspace={workspace}
            workspaces={workspaces}
            onWorkspaceChange={setWorkspaceId}
            disabledReason={
              disabledReason ??
              (noWorkspace
                ? 'Create a workspace to start a conversation.'
                : workspace === null
                  ? 'Loading workspaces'
                  : needsSetup
                    ? 'Set your market and currency to start.'
                    : null)
            }
            onSend={send}
          />
          {error !== null ? (
            <p role="alert" className="px-1 text-small text-ink">
              {error}
            </p>
          ) : null}
          {noWorkspace ? (
            <Button className="self-start" onClick={() => go({ name: 'workspace-new' })}>
              Create a workspace
            </Button>
          ) : null}
          <ul aria-label="Suggestions" className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {nothingConnected ? (
              <li className="md:col-span-2">
                <MutedPanel className="flex flex-col items-start gap-3 md:flex-row md:items-center">
                  <PlugsConnectedIcon aria-hidden="true" className="size-5 text-ink-2" />
                  <span className="min-w-0 text-body text-ink md:flex-1">
                    Nothing is connected. No case is made up for you.
                  </span>
                  <Button size="sm" onClick={() => go({ name: 'settings' })}>
                    Open Connections
                  </Button>
                </MutedPanel>
              </li>
            ) : null}
            {SUGGESTIONS.filter((s, i) => !(nothingConnected && i === 0)).map((s) => (
              <li key={s.label}>
                <button
                  type="button"
                  onClick={() => {
                    composer.current?.fill(s.fill);
                    if (s.pick) composer.current?.openFilePicker();
                  }}
                  className="press flex h-full w-full items-center rounded-input border border-line bg-card px-4 py-3 text-left text-small text-ink-2 hover:border-line-strong hover:text-ink"
                >
                  {s.label}
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => go({ name: 'open-case' })}
                className="press flex h-full w-full items-center rounded-input border border-line bg-card px-4 py-3 text-left text-small text-ink-2 hover:border-line-strong hover:text-ink"
              >
                Open a case
              </button>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
