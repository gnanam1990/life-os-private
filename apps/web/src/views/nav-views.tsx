import type { Case, Observation, Watch } from '@lifeos/contracts';
import { CasesScreen, type CaseListItem } from '../features/cases/cases-screen.js';
import { PlannerScreen, type PlannerDay } from '../features/planner/planner-screen.js';
import { Watchlist, type WatchRow } from '../features/first-case/watchlist.js';
import { ApprovalInbox } from '../features/approvals/approval-inbox.js';
import { apiGet, apiPatch, hasList, describeFailure, withRevision } from '../api.js';
import { go } from '../router.js';
import type { Transport } from '../transport.js';
import { useLoad, type Loaded } from '../use-load.js';

export function LoadFailure({ what, loaded }: { what: string; loaded: Loaded<unknown> & { reload: () => void } }) {
  if (loaded.state !== 'error') return null;
  return (
    <div role="alert">
      <p>
        Could not load {what}. {describeFailure(loaded)}
      </p>
      <button type="button" onClick={loaded.reload}>Try again</button>
    </div>
  );
}

function toListItem(c: Case, names: ReadonlyMap<string, string>): CaseListItem {
  const name = names.get(c.workspaceId);
  return { id: c.id, workspaceId: c.workspaceId, ...(name !== undefined ? { workspaceName: name } : {}), role: 'owner', state: c.state === 'watching' ? 'waiting' : c.state, title: c.objective, deadline: null, updatedAt: c.updatedAt };
}

export function CasesView({ transport }: { transport: Transport }) {
  const loaded = useLoad(() => apiGet<{ cases: Case[] }>(transport, '/v1/cases', hasList('cases')), 'cases');
  const spaces = useLoad(() => apiGet<{ id: string; name: string }[]>(transport, '/v1/workspaces', Array.isArray), 'workspaces');
  if (loaded.state !== 'ready') return loaded.state === 'loading' ? <p role="status">Loading cases</p> : <LoadFailure what="cases" loaded={loaded} />;
  const cases = loaded.data.cases;
  // Names are a display nicety: when the workspace list fails the id shows instead.
  const names = new Map(spaces.state === 'ready' ? spaces.data.map((w) => [w.id, w.name] as const) : []);
  const archive = (id: string): void => {
    const found = cases.find((c) => c.id === id);
    if (found === undefined) return;
    void apiPatch(transport, withRevision(`/v1/cases/${id}`, found.revision), { state: 'done' }).then(loaded.reload);
  };
  return (
    <CasesScreen
      key={`${cases.map((c) => `${c.id}:${c.revision}`).join(',')}|${names.size}`}
      loadCases={async () => cases.map((c) => toListItem(c, names))}
      visibleWorkspaceIds={[...new Set(cases.map((c) => c.workspaceId))]}
      onOpenCase={(id) => go({ name: 'case', id, tab: 'capture' })}
      onArchiveCase={archive}
    />
  );
}

export function PlansView({ transport }: { transport: Transport }) {
  const loaded = useLoad(() => apiGet<{ days: PlannerDay[] }>(transport, '/v1/plans', hasList('days')), 'plans');
  if (loaded.state === 'error') return <LoadFailure what="plans" loaded={loaded} />;
  if (loaded.state === 'loading') return <PlannerScreen status="loading" />;
  return <PlannerScreen status={loaded.data.days.length === 0 ? 'empty' : 'success'} days={loaded.data.days} />;
}

type ListedWatch = Watch & { observations: Observation[]; spentUsd: number };

export function toWatchRow(w: ListedWatch): WatchRow {
  const last = w.observations[w.observations.length - 1];
  return {
    id: w.id,
    subject: `${w.subject.modelNumber} (${w.subject.condition}, ${w.subject.market})`,
    state: w.state === 'capped' ? 'stopped' : w.state,
    target: w.target,
    latestObservation: last?.price ?? null,
    trackingSince: w.createdAt.slice(0, 10),
    observations: w.observations.map((o) => ({ amount: o.price, observedAt: o.observedAt })),
    spentTotal: { amountMinor: Math.round(w.spentUsd * 100), currency: 'USD' },
  };
}

export function WatchlistView({ transport }: { transport: Transport }) {
  const loaded = useLoad(() => apiGet<{ watches: ListedWatch[] }>(transport, '/v1/watches', hasList('watches')), 'watches');
  if (loaded.state !== 'ready') return loaded.state === 'loading' ? <p role="status">Loading the watchlist</p> : <LoadFailure what="the watchlist" loaded={loaded} />;
  return <Watchlist watches={loaded.data.watches.map(toWatchRow)} replaceRemaining={null} today={new Date().toISOString().slice(0, 10)} />;
}

export function ApprovalsView({ transport }: { transport: Transport }) {
  return <ApprovalInbox transport={transport} approverId="owner" previews={[]} />;
}
