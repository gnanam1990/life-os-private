import type { ReactNode } from 'react';
import type { Workspace } from '@lifeos/contracts';
import { lazyNamed } from '../lazy-route.js';

// Each template's screen is its own chunk; only the open workspace's screen loads.
const DeveloperWorkspaceScreen = lazyNamed(() => import('../features/workspaces/developer/developer-screen.js'), 'DeveloperWorkspaceScreen');
const EducationWorkspaceScreen = lazyNamed(() => import('../features/workspaces/education/education-screen.js'), 'EducationWorkspaceScreen');
const EventsWorkspaceScreen = lazyNamed(() => import('../features/workspaces/events/events-screen.js'), 'EventsWorkspaceScreen');
const FamilyWorkspace = lazyNamed(() => import('../features/workspaces/family/family-workspace.js'), 'FamilyWorkspace');
const FinanceWorkspace = lazyNamed(() => import('../features/workspaces/finance/finance-workspace.js'), 'FinanceWorkspace');
const HealthWorkspaceScreen = lazyNamed(() => import('../features/workspaces/health/health-screen.js'), 'HealthWorkspaceScreen');
const IndustryWorkspaceScreen = lazyNamed(() => import('../features/workspaces/industry/industry-screen.js'), 'IndustryWorkspaceScreen');
const OfficeWorkspaceScreen = lazyNamed(() => import('../features/workspaces/office/office-screen.js'), 'OfficeWorkspaceScreen');
const PersonalWorkspaceScreen = lazyNamed(() => import('../features/workspaces/personal/personal-screen.js'), 'PersonalWorkspaceScreen');
const PropertyWorkspaceScreen = lazyNamed(() => import('../features/workspaces/property/property-screen.js'), 'PropertyWorkspaceScreen');
const ShoppingWorkspace = lazyNamed(() => import('../features/workspaces/shopping/shopping-workspace.js'), 'ShoppingWorkspace');
const StartupWorkspaceScreen = lazyNamed(() => import('../features/workspaces/startup/startup-screen.js'), 'StartupWorkspaceScreen');
const SubscriptionsWorkspace = lazyNamed(() => import('../features/workspaces/subscriptions/subscriptions-workspace.js'), 'SubscriptionsWorkspace');
const TradingWorkspaceScreen = lazyNamed(() => import('../features/workspaces/trading/trading-screen.js'), 'TradingWorkspaceScreen');
const TravelWorkspace = lazyNamed(() => import('../features/workspaces/travel/travel-workspace.js'), 'TravelWorkspace');
const VehiclesWorkspaceScreen = lazyNamed(() => import('../features/workspaces/vehicles/vehicles-screen.js'), 'VehiclesWorkspaceScreen');

// Each template's screen, mounted in its empty state: this version stores no
// template-specific records yet, so the screen says so instead of showing
// invented rows. The values passed below are never rendered while empty.
const NO_CURRENCY = { amountMinor: 0, currency: 'XXX' };

export function workspaceTemplateScreen(ws: Workspace, nowIso: string): ReactNode {
  const empty = { status: 'empty' as const, emptyText: `No ${ws.name} records are stored yet. Cases in this workspace are listed above.` };
  const emptyState = { state: 'empty' as const, emptyMessage: empty.emptyText };
  const monitor = { name: `${ws.name} files`, lastImportAt: null, intervalDays: 30, nowIso };
  switch (ws.template) {
    case 'developer':
      return <DeveloperWorkspaceScreen {...empty} repositoryChosen={false} diffFiles={[]} proposal={null} contradictions={[]} verdict={null} outcomeChecked={false} />;
    case 'education':
      return <EducationWorkspaceScreen {...empty} monitor={monitor} dates={[]} studyBlocks={[]} courses={[]} fundingTarget={NO_CURRENCY} fundingSaved={NO_CURRENCY} feeReceiptAttached={false} />;
    case 'events':
      return <EventsWorkspaceScreen {...empty} monitor={monitor} milestones={[]} vendorQuotes={[]} budget={NO_CURRENCY} dependencies={[]} scenarios={[]} nowIso={nowIso} />;
    case 'family':
      return <FamilyWorkspace {...emptyState} />;
    case 'finance':
      return <FinanceWorkspace {...emptyState} />;
    case 'health':
      return <HealthWorkspaceScreen {...empty} appointments={[]} documents={[]} reminders={[]} />;
    case 'industry':
      return <IndustryWorkspaceScreen {...empty} monitor={monitor} parts={[]} lossPerDay={null} downtimeDays={{ low: 0, base: 0, high: 0 }} axes={[]} readings={[]} maintenance={[]} signOff={null} nowIso={nowIso} />;
    case 'office':
      return <OfficeWorkspaceScreen {...empty} monitor={monitor} busyBlocks={[]} meetings={[]} reimbursements={[]} nowIso={nowIso} />;
    case 'personal':
      return <PersonalWorkspaceScreen {...empty} monitor={monitor} documents={[]} />;
    case 'property':
      return <PropertyWorkspaceScreen {...empty} monitor={monitor} calendar={[]} rentRows={[]} repairs={[]} />;
    case 'shopping':
      return <ShoppingWorkspace {...emptyState} />;
    case 'startup':
      return <StartupWorkspaceScreen {...empty} monitor={monitor} postedBalance={NO_CURRENCY} committed={[]} invoices={[]} payroll={[]} runwayRows={[]} nowIso={nowIso} />;
    case 'subscriptions':
      return <SubscriptionsWorkspace {...emptyState} />;
    case 'trading':
      return <TradingWorkspaceScreen {...empty} monitor={monitor} totalValue={NO_CURRENCY} holdings={[]} journal={[]} alerts={[]} />;
    case 'travel':
      return <TravelWorkspace {...emptyState} />;
    case 'vehicles':
      return <VehiclesWorkspaceScreen {...empty} monitor={monitor} fuel={null} service={null} insurance={null} distance={0} odometerConfirmed={false} serviceOptions={[]} providerTerms="" reminders={[]} />;
    default:
      return null;
  }
}
