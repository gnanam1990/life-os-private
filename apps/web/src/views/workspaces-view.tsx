import type { Case, Workspace } from '@lifeos/contracts';
import { caseTitle } from '@lifeos/core';
import { Masked } from '../components/ui/masked.js';
import { apiGet, hasList, type ApiResult } from '../api.js';
import { routeHref } from '../router.js';
import type { Transport } from '../transport.js';
import { useLoad } from '../use-load.js';
import { Skeleton } from '../components/ui/feedback.js';
import { Lazy } from '../lazy-route.js';
import { LoadFailure } from './load-failure.js';
import { workspaceTemplateScreen } from './workspace-screens.js';

interface WorkspacesData {
  workspaces: Workspace[];
  cases: Case[];
}

async function loadWorkspaces(transport: Transport): Promise<ApiResult<WorkspacesData>> {
  const [ws, cases] = await Promise.all([apiGet<Workspace[]>(transport, '/v1/workspaces', Array.isArray), apiGet<{ cases: Case[] }>(transport, '/v1/cases', hasList('cases'))]);
  if (!ws.ok) return ws;
  if (!cases.ok) return cases;
  return { ok: true, data: { workspaces: ws.data, cases: cases.data.cases }, meta: {} };
}

export function WorkspacesView({ transport }: { transport: Transport }) {
  const loaded = useLoad(() => loadWorkspaces(transport), 'workspaces');
  if (loaded.state !== 'ready') return loaded.state === 'loading' ? <p role="status">Loading workspaces</p> : <LoadFailure what="workspaces" loaded={loaded} />;
  const { workspaces, cases } = loaded.data;
  return (
    <section aria-label="Workspaces">
      <h1>Workspaces</h1>
      {workspaces.length === 0 ? <p>No workspaces yet. Opening a case creates one for its kind of decision.</p> : null}
      <ul>
        {workspaces.map((w) => (
          <li key={w.id}>
            <a href={routeHref({ name: 'workspace', id: w.id })}>{w.name}</a> · {w.template} · {cases.filter((c) => c.workspaceId === w.id).length} cases
          </li>
        ))}
      </ul>
      <a href={routeHref({ name: 'workspace-new' })}>New workspace</a>
    </section>
  );
}

const ROUTE_TEXT: Record<Workspace['modelRoute'], string> = {
  states_only: 'Only states leave this device',
  text_with_preview: 'Text leaves this device after you preview it',
  local: 'A model on this device only',
  none: 'No model calls',
};

export function WorkspacePage({ transport, id }: { transport: Transport; id: string }) {
  const loaded = useLoad(() => loadWorkspaces(transport), `workspace:${id}`);
  if (loaded.state !== 'ready') return loaded.state === 'loading' ? <p role="status">Loading the workspace</p> : <LoadFailure what="the workspace" loaded={loaded} />;
  const ws = loaded.data.workspaces.find((w) => w.id === id);
  if (ws === undefined) return <p role="alert">This workspace does not exist in this vault.</p>;
  const cases = loaded.data.cases.filter((c) => c.workspaceId === id);
  return (
    <article aria-label={ws.name}>
      <p>
        <a href={routeHref({ name: 'workspaces' })}>Workspaces</a>
      </p>
      <h1>{ws.name}</h1>
      <p>
        {ws.template} · {ROUTE_TEXT[ws.modelRoute]} · keeps records {ws.retentionDays === null ? 'until you delete them' : `${ws.retentionDays} days`}
      </p>
      <h2>Cases</h2>
      {cases.length === 0 ? <p>No cases in this workspace.</p> : (
        <ul>
          {cases.map((c) => (
            <li key={c.id}>
              <a href={routeHref({ name: 'case', id: c.id, tab: 'capture' })}><Masked>{caseTitle(c.objective)}</Masked></a> · {c.state}
            </li>
          ))}
        </ul>
      )}
      <Lazy fallback={<Skeleton className="h-40 rounded-card" />}>{workspaceTemplateScreen(ws, new Date().toISOString())}</Lazy>
    </article>
  );
}
