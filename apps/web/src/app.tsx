import { useState } from 'react';
import type { Transport } from './transport.js';
import { PrivateDisplayContext } from './private-display.js';
import { Today } from './views/today.js';
import { Receipt } from './views/receipt.js';
import { StandardView } from './views/standard.js';
import { Settings } from './views/settings.js';
import { SimpleList } from './views/simple-list.js';
import { OpenCase } from './views/open-case.js';
import {
  BinocularsIcon,
  CalendarCheckIcon,
  FoldersIcon,
  GearSixIcon,
  MapTrifoldIcon,
  ReceiptIcon,
  ScalesIcon,
  VaultIcon,
} from '@phosphor-icons/react';
import { AppShell, TopBarControls, type ShellNavItem } from './components/app-shell/index.js';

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

// Primary navigation (04-UIUX-SPEC 4.2). Add a screen: add its View above,
// an item here (or in SECONDARY_NAV) and a line in the <AppShell> body.
const NAV: readonly (ShellNavItem & { id: View })[] = [
  { id: 'today', label: 'Today', icon: CalendarCheckIcon },
  { id: 'cases', label: 'Cases', icon: FoldersIcon },
  { id: 'plans', label: 'Plans', icon: MapTrifoldIcon },
  { id: 'watchlist', label: 'Watchlist', icon: BinocularsIcon },
  { id: 'decisions', label: 'Decisions', icon: ScalesIcon },
  { id: 'vaults', label: 'Vaults', icon: VaultIcon },
];
const SECONDARY_NAV: readonly (ShellNavItem & { id: View })[] = [
  { id: 'receipt', label: 'Receipt', icon: ReceiptIcon },
  { id: 'settings', label: 'Settings', icon: GearSixIcon },
];
const PHONE_TABS: readonly View[] = ['today', 'cases', 'watchlist'];
const VIEWS: readonly string[] = [...NAV, ...SECONDARY_NAV].map((n) => n.id);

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
      <AppShell
        nav={NAV}
        secondaryNav={SECONDARY_NAV}
        phoneTabs={PHONE_TABS}
        current={view}
        onNavigate={(id) => {
          if (VIEWS.includes(id)) setView(id as View);
        }}
        primaryAction={{ label: 'Open a case', onSelect: () => setView('open-case') }}
        controls={
          <TopBarControls
            privateDisplay={{ on: privateDisplay, onChange: setPrivateDisplay }}
            approvals={{ onOpen: () => setView('approvals'), current: view === 'approvals' }}
          />
        }
      >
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
      </AppShell>
    </PrivateDisplayContext.Provider>
  );
}
