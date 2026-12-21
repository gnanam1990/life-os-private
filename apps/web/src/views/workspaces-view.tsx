import type { Case, Workspace } from '@lifeos/contracts';
import { caseTitle } from '@lifeos/core';
import { Masked } from '../components/ui/masked.js';
import { apiGet, hasList, type ApiResult } from '../api.js';
import { routeHref } from '../router.js';
import type { Transport } from '../transport.js';
import { useLoad } from '../use-load.js';
import { Skeleton } from '../components/ui/feedback.js';
import { Card, CardHeader } from '../components/ui/card.js';
import { Lazy } from '../lazy-route.js';
import { LoadFailure } from './load-failure.js';
import { workspaceTemplateScreen } from './workspace-screens.js';

interface WorkspacesData {
  workspaces: Workspace[];
  cases: Case[];
}

/** The template as a person reads it ("subscriptions" -> "Subscriptions"); a custom workspace has no template name. */
export function templateLabel(template: Workspace['template']): string | null {
  if (template === 'custom') return null;
  return `${template[0]?.toUpperCase() ?? ''}${template.slice(1)}`;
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
        {workspaces.map((w) => {
          const label = templateLabel(w.template);
          return (
            <li key={w.id}>
              <a href={routeHref({ name: 'workspace', id: w.id })}>{w.name}</a>
              {label !== null ? ` · ${label}` : ''} · {cases.filter((c) => c.workspaceId === w.id).length} cases
            </li>
          );
        })}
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
  const label = templateLabel(ws.template);
  return (
    <article aria-label={ws.name} className="flex flex-col gap-4">
      <p className="my-0">
        <a href={routeHref({ name: 'workspaces' })}>Workspaces</a>
      </p>
      <Card as="section" aria-label="Workspace details" className="my-0 flex flex-col gap-3">
        <h1 className="my-0">{ws.name}</h1>
        <dl className="my-0 grid gap-x-4 gap-y-1 sm:grid-cols-[10rem_1fr]">
          {label !== null ? (
            <>
              <dt className="font-medium">Template</dt>
              <dd className="m-0">{label}</dd>
            </>
          ) : null}
          <dt className="font-medium">Model</dt>
          <dd className="m-0">{ROUTE_TEXT[ws.modelRoute]}</dd>
          <dt className="font-medium">Keeps records</dt>
          <dd className="m-0">{ws.retentionDays === null ? 'Until you delete them' : `${ws.retentionDays} days`}</dd>
        </dl>
      </Card>
      <Card as="section" aria-label="Cases" className="my-0 flex flex-col gap-2">
        <CardHeader title="Cases" context={cases.length > 0 ? String(cases.length) : undefined} className="mb-0" />
        {cases.length === 0 ? <p className="my-0">No cases in this workspace.</p> : (
          <ul className="my-0">
            {cases.map((c) => (
              <li key={c.id}>
                <a href={routeHref({ name: 'case', id: c.id, tab: 'capture' })}><Masked>{caseTitle(c.objective)}</Masked></a> · {c.state}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Lazy fallback={<Skeleton className="h-40 rounded-card" />}>{workspaceTemplateScreen(ws, new Date().toISOString())}</Lazy>
    </article>
  );
}
