import type { ReactNode } from 'react';
import { apiGet, describeFailure, hasList } from '../../api.js';
import { CASE_TABS, routeHref, type CaseTab } from '../../router.js';
import type { Transport } from '../../transport.js';
import { useLoad } from '../../use-load.js';
import type { CasePayload, CaseTabProps } from './case-data.js';
import { CaptureTab } from './capture-tab.js';
import { CompareTab } from './compare-tab.js';
import { DecideTab } from './decide-tab.js';
import { OpinionsTab, PlanTab } from './judgement-tabs.js';
import { OutcomeTab } from './outcome-tab.js';
import { ReceiptTab } from './receipt-tab.js';

export const TAB_LABELS: Record<CaseTab, string> = {
  capture: 'Capture',
  compare: 'Compare offers',
  plan: 'Plan impact',
  opinions: 'Opinions',
  decide: 'Decide',
  receipt: 'Receipt',
  outcome: 'Outcome',
};

export const TAB_VIEWS: Record<CaseTab, (props: CaseTabProps) => ReactNode> = {
  capture: CaptureTab,
  compare: CompareTab,
  plan: PlanTab,
  opinions: OpinionsTab,
  decide: DecideTab,
  receipt: ReceiptTab,
  outcome: OutcomeTab,
};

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
  const View = TAB_VIEWS[tab];
  return (
    <article aria-label="Case" className="lo-case">
      <header>
        <p>
          <a href="#/cases">Cases</a> / {data.workspaceName ?? 'No workspace'}
        </p>
        <h1>{data.case.objective}</h1>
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
      <View transport={transport} data={data} reload={loaded.reload} />
    </article>
  );
}
