import { useState } from 'react';
import type { Transport } from './transport.js';
import { PrivateDisplayContext } from './private-display.js';
import { Today } from './views/today.js';
import { Receipt } from './views/receipt.js';
import { StandardView } from './views/standard.js';
import { Settings } from './views/settings.js';
import { SimpleList } from './views/simple-list.js';
import { OpenCase } from './views/open-case.js';

export type View =
  | 'today'
  | 'cases'
  | 'open-case'
  | 'plans'
  | 'watchlist'
  | 'decisions'
  | 'vaults'
  | 'receipt'
  | 'settings'
  | 'standard'
  | 'approvals';

const NAV: { view: View; label: string }[] = [
  { view: 'today', label: 'Today' },
  { view: 'cases', label: 'Cases' },
  { view: 'plans', label: 'Plans' },
  { view: 'watchlist', label: 'Watchlist' },
  { view: 'decisions', label: 'Decisions' },
  { view: 'vaults', label: 'Vaults' },
  { view: 'approvals', label: 'Approvals' },
];

export function App({
  transport,
  initialView = 'today',
  privateDisplay: initialPrivate = false,
}: {
  transport: Transport;
  initialView?: View;
  privateDisplay?: boolean;
}) {
  const [view, setView] = useState<View>(initialView);
  const [privateDisplay, setPrivateDisplay] = useState(initialPrivate);

  return (
    <PrivateDisplayContext.Provider value={privateDisplay}>
      <div data-theme="light" className="lo-shell">
        <header>
          <nav aria-label="Main">
            <ul>
              {NAV.map((n) => (
                <li key={n.view}>
                  <button type="button" aria-current={view === n.view ? 'page' : undefined} onClick={() => setView(n.view)}>
                    {n.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <button type="button" aria-pressed={privateDisplay} onClick={() => setPrivateDisplay((p) => !p)}>
            Private display
          </button>
          <button type="button" onClick={() => setView('receipt')}>Receipt</button>
          <button type="button" onClick={() => setView('settings')}>Settings</button>
          <button type="button" onClick={() => setView('open-case')}>Open a case</button>
        </header>
        <main>
          {view === 'today' ? <Today transport={transport} /> : null}
          {view === 'cases' ? <SimpleList transport={transport} path="/v1/cases" title="Cases" /> : null}
          {view === 'open-case' ? <OpenCase transport={transport} /> : null}
          {view === 'plans' ? <SimpleList transport={transport} path="/v1/plans" title="Plans" /> : null}
          {view === 'watchlist' ? <SimpleList transport={transport} path="/v1/watches" title="Watchlist" /> : null}
          {view === 'decisions' ? <SimpleList transport={transport} path="/v1/decisions" title="Decisions" /> : null}
          {view === 'vaults' ? <SimpleList transport={transport} path="/v1/vaults" title="Vaults" /> : null}
          {view === 'approvals' ? <SimpleList transport={transport} path="/v1/approvals" title="Approval inbox" /> : null}
          {view === 'receipt' ? <Receipt transport={transport} /> : null}
          {view === 'settings' ? <Settings transport={transport} /> : null}
          {view === 'standard' ? <StandardView /> : null}
        </main>
        <nav aria-label="Phone" className="lo-bottom-bar">
          <ul>
            {(['today', 'cases', 'watchlist'] as const).map((v) => (
              <li key={v}>
                <button type="button" onClick={() => setView(v)}>
                  {v[0]?.toUpperCase() + v.slice(1)}
                </button>
              </li>
            ))}
            <li>
              <button type="button">More</button>
            </li>
          </ul>
        </nav>
      </div>
    </PrivateDisplayContext.Provider>
  );
}
