import { useMemo, useState, type ReactNode } from 'react';
import {
  BinocularsIcon,
  CalendarCheckIcon,
  FoldersIcon,
  GearSixIcon,
  MapTrifoldIcon,
  MicrophoneIcon,
  ReceiptIcon,
  ScalesIcon,
  SquaresFourIcon,
  VaultIcon,
} from '@phosphor-icons/react';
import type { Transport } from './transport.js';
import { PrivateDisplayContext } from './private-display.js';
import { AppShell, TopBarControls, type ShellNavItem } from './components/app-shell/index.js';
import { go, useRoute, type Route } from './router.js';
import { Today } from './views/today.js';
import { Receipt } from './views/receipt.js';
import { StandardView } from './views/standard.js';
import { Settings } from './views/settings.js';
import { OpenCase } from './views/open-case.js';
import { CasePage } from './views/case/case-page.js';
import { ApprovalsView, CasesView, PlansView, WatchlistView } from './views/nav-views.js';
import { DecisionsView } from './views/decisions-view.js';
import { VaultsView, WorkspaceNewView } from './views/vault-views.js';
import { WorkspacePage, WorkspacesView } from './views/workspaces-view.js';
import { RecoveryView, VoiceView } from './views/tool-views.js';
import { RecoveryShell } from './features/recovery/recovery-shell.js';

export type View =
  | 'today'
  | 'cases'
  | 'open-case'
  | 'plans'
  | 'watchlist'
  | 'decisions'
  | 'vaults'
  | 'workspaces'
  | 'receipt'
  | 'settings'
  | 'recovery'
  | 'voice'
  | 'standard'
  | 'approvals';

// Primary navigation (04-UIUX-SPEC 4.2). Add a screen: add its route in
// router.ts, an item here (or in SECONDARY_NAV) and a case in screenFor.
const NAV: readonly ShellNavItem[] = [
  { id: 'today', label: 'Today', icon: CalendarCheckIcon },
  { id: 'cases', label: 'Cases', icon: FoldersIcon },
  { id: 'plans', label: 'Plans', icon: MapTrifoldIcon },
  { id: 'watchlist', label: 'Watchlist', icon: BinocularsIcon },
  { id: 'decisions', label: 'Decisions', icon: ScalesIcon },
  { id: 'workspaces', label: 'Workspaces', icon: SquaresFourIcon },
  { id: 'vaults', label: 'Vaults', icon: VaultIcon },
];
const SECONDARY_NAV: readonly ShellNavItem[] = [
  { id: 'receipt', label: 'Receipt', icon: ReceiptIcon },
  { id: 'voice', label: 'Ask about a document', icon: MicrophoneIcon },
  { id: 'settings', label: 'Settings', icon: GearSixIcon },
];
const PHONE_TABS: readonly string[] = ['today', 'cases', 'watchlist'];
const NAV_IDS = new Set<string>([...NAV, ...SECONDARY_NAV].map((n) => n.id));

function viewRoute(view: View): Route {
  if (view === 'decisions') return { name: 'decisions', tab: 'records' };
  if (view === 'receipt') return { name: 'receipt', caseId: null };
  return { name: view };
}

/** The nav item a route belongs to, so a case page keeps "Cases" highlighted. */
function navIdFor(route: Route): string {
  if (route.name === 'case') return 'cases';
  if (route.name === 'workspace' || route.name === 'workspace-new') return 'workspaces';
  if (route.name === 'recovery') return 'settings';
  return route.name;
}

function screenFor(route: Route, transport: Transport): ReactNode {
  switch (route.name) {
    case 'today': return <Today transport={transport} />;
    case 'cases': return <CasesView transport={transport} />;
    case 'case': return <CasePage key={route.id} transport={transport} id={route.id} tab={route.tab} />;
    case 'open-case': return <OpenCase transport={transport} />;
    case 'plans': return <PlansView transport={transport} />;
    case 'watchlist': return <WatchlistView transport={transport} />;
    case 'decisions': return <DecisionsView transport={transport} tab={route.tab} />;
    case 'vaults': return <VaultsView transport={transport} />;
    case 'workspaces': return <WorkspacesView transport={transport} />;
    case 'workspace': return <WorkspacePage key={route.id} transport={transport} id={route.id} />;
    case 'workspace-new': return <WorkspaceNewView transport={transport} />;
    case 'approvals': return <ApprovalsView transport={transport} />;
    case 'receipt': return <Receipt transport={transport} caseId={route.caseId} />;
    case 'settings': return <Settings transport={transport} />;
    case 'recovery': return <RecoveryView transport={transport} />;
    case 'voice': return <VoiceView transport={transport} />;
    case 'standard': return <StandardView />;
  }
}

export function App({
  transport,
  initialView = 'today',
  privateDisplay: initialPrivate = false,
}: {
  transport: Transport;
  initialView?: View;
  privateDisplay?: boolean;
}) {
  const fallback = useMemo(() => viewRoute(initialView), [initialView]);
  const route = useRoute(fallback);
  const [privateDisplay, setPrivateDisplay] = useState(initialPrivate);

  return (
    <PrivateDisplayContext.Provider value={privateDisplay}>
      <AppShell
        nav={NAV}
        secondaryNav={SECONDARY_NAV}
        phoneTabs={PHONE_TABS}
        current={navIdFor(route)}
        onNavigate={(id) => {
          if (NAV_IDS.has(id)) go(viewRoute(id as View));
        }}
        primaryAction={{ label: 'Open a case', onSelect: () => go({ name: 'open-case' }) }}
        controls={
          <TopBarControls
            privateDisplay={{ on: privateDisplay, onChange: setPrivateDisplay }}
            approvals={{ onOpen: () => go({ name: 'approvals' }), current: route.name === 'approvals' }}
          />
        }
      >
        {/* The panic lock stays reachable on every screen. */}
        <RecoveryShell transport={transport}>{screenFor(route, transport)}</RecoveryShell>
      </AppShell>
    </PrivateDisplayContext.Provider>
  );
}
