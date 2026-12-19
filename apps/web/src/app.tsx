import { useMemo, useState, type ReactNode } from 'react';
import type { Transport } from './transport.js';
import { PrivateDisplayContext } from './private-display.js';
import { ChatShell } from './chat/chat-shell.js';
import { useRoute, type Route } from './router.js';
import { RecoveryShell } from './features/recovery/recovery-shell.js';
import { Lazy, lazyNamed } from './lazy-route.js';

// Every Library and settings page is its own chunk (tools/check-bundle.mjs holds the budget).
const Today = lazyNamed(() => import('./views/today.js'), 'Today');
const Receipt = lazyNamed(() => import('./views/receipt.js'), 'Receipt');
const StandardView = lazyNamed(() => import('./views/standard.js'), 'StandardView');
const Settings = lazyNamed(() => import('./views/settings.js'), 'Settings');
const OpenCase = lazyNamed(() => import('./views/open-case.js'), 'OpenCase');
const ApprovalsView = lazyNamed(() => import('./views/approvals-view.js'), 'ApprovalsView');
const CasesView = lazyNamed(() => import('./views/nav-views.js'), 'CasesView');
const PlansView = lazyNamed(() => import('./views/nav-views.js'), 'PlansView');
const WatchlistView = lazyNamed(() => import('./views/nav-views.js'), 'WatchlistView');
const DecisionsView = lazyNamed(() => import('./views/decisions-view.js'), 'DecisionsView');
const VaultsView = lazyNamed(() => import('./views/vault-views.js'), 'VaultsView');
const WorkspaceNewView = lazyNamed(() => import('./views/vault-views.js'), 'WorkspaceNewView');
const WorkspacePage = lazyNamed(() => import('./views/workspaces-view.js'), 'WorkspacePage');
const WorkspacesView = lazyNamed(() => import('./views/workspaces-view.js'), 'WorkspacesView');
const RecoveryView = lazyNamed(() => import('./views/tool-views.js'), 'RecoveryView');
const VoiceView = lazyNamed(() => import('./views/tool-views.js'), 'VoiceView');

export type View =
  | 'new'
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

// The chat shell replaces the old navigation (CHAT-UI, D-chat-*): conversations in the
// sidebar, the old screens under Library. Add a screen: its route in router.ts, a Library item
// in chat/sidebar/sidebar.tsx and a case in screenFor.

function viewRoute(view: View): Route {
  if (view === 'decisions') return { name: 'decisions', tab: 'records' };
  if (view === 'receipt') return { name: 'receipt', caseId: null };
  return { name: view };
}

function screenFor(route: Route, transport: Transport): ReactNode {
  switch (route.name) {
    case 'today': return <Today transport={transport} />;
    case 'cases': return <CasesView transport={transport} />;
    // The shell renders these itself (thread column, new conversation, case redirect).
    case 'new':
    case 'thread':
    case 'case':
      return null;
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
  initialView = 'new',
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
      {/* The lock state wraps every screen; its controls live in the top bar. */}
      <RecoveryShell transport={transport} bar={false}>
        <ChatShell
          transport={transport}
          route={route}
          privateDisplay={{ on: privateDisplay, onChange: setPrivateDisplay }}
          // Keyed by screen: a new screen rises in once; a tab or filter change inside it does not move.
          page={(r) => (
            <div key={r.name} className="animate-route-in">
              <Lazy>{screenFor(r, transport)}</Lazy>
            </div>
          )}
        />
      </RecoveryShell>
    </PrivateDisplayContext.Provider>
  );
}
