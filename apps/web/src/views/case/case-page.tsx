import type { ComponentType } from 'react';
import { apiGet, describeFailure, hasList } from '../../api.js';
import { CardSkeleton } from '../../components/ui/card-templates.js';
import { Lazy, lazyNamed } from '../../lazy-route.js';
import { CASE_TABS, routeHref, type CaseTab } from '../../router.js';
import type { Transport } from '../../transport.js';
import { useLoad } from '../../use-load.js';
import type { CasePayload, CaseTabProps } from './case-data.js';
import { Masked } from '../../components/ui/masked.js';
import { caseTitle } from '@lifeos/core';

export const TAB_LABELS: Record<CaseTab, string> = {
  capture: 'Capture',
  compare: 'Compare offers',
  plan: 'Plan impact',
  opinions: 'Opinions',
  decide: 'Decide',
  receipt: 'Receipt',
  outcome: 'Outcome',
};

// Each tab is its own chunk (Compare brings the OpenUI renderer, Decide the draft studio); a tab
// loads when it is shown, behind <CaseTabView>'s board skeleton.
export const TAB_VIEWS: Record<CaseTab, ComponentType<CaseTabProps>> = {
  capture: lazyNamed(() => import('./capture-tab.js'), 'CaptureTab'),
  compare: lazyNamed(() => import('./compare-tab.js'), 'CompareTab'),
  plan: lazyNamed(() => import('./judgement-tabs.js'), 'PlanTab'),
  opinions: lazyNamed(() => import('./judgement-tabs.js'), 'OpinionsTab'),
  decide: lazyNamed(() => import('./decide-tab.js'), 'DecideTab'),
  receipt: lazyNamed(() => import('./receipt-tab.js'), 'ReceiptTab'),
  outcome: lazyNamed(() => import('./outcome-tab.js'), 'OutcomeTab'),
};

/** One case tab, with a board skeleton while its code loads. */
export function CaseTabView({ tab, ...props }: CaseTabProps & { tab: CaseTab }) {
  const View = TAB_VIEWS[tab];
  return (
    <Lazy fallback={<CardSkeleton template="board" />}>
      <View {...props} />
    </Lazy>
  );
}

export function CasePage({ transport, id, tab }: { transport: Transport; id: string; tab: CaseTab }) {
  const loaded = useLoad(() => apiGet<CasePayload>(transport, `/v1/cases/${id}`, (d) => hasList('offers')(d) && hasList('tripComponents')(d) && hasList('documents')(d)), id);
  if (loaded.state === 'loading') return <p role="status">Loading the case</p>;
  if (loaded.state === 'error') {
    return (
      <div role="alert">
        <p>Could not load this case. {describeFailure(loaded)}</p>
        <button type="button" onClick={loaded.reload}>Try again</button>
      </div>
    );
  }
  const data = loaded.data;
  return (
    <article aria-label="Case" className="lo-case">
      <header>
        <p>
          <a href="#/cases">Cases</a> / {data.workspaceName ?? 'No workspace'}
        </p>
        <h1><Masked>{caseTitle(data.case.objective)}</Masked></h1>
        <p>
          State: <strong>{data.case.state}</strong> · {data.case.template.replace(/_/g, ' ')} · {data.case.currency}
        </p>
      </header>
      <nav aria-label="Case steps">
        <ul>
          {CASE_TABS.map((t) => (
            <li key={t}>
              <a href={routeHref({ name: 'case', id, tab: t })} aria-current={t === tab ? 'page' : undefined}>
                {TAB_LABELS[t]}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <CaseTabView tab={tab} transport={transport} data={data} reload={loaded.reload} />
    </article>
  );
}
