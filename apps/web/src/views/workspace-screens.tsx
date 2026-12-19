import type { ReactNode } from 'react';
import type { Workspace } from '@lifeos/contracts';
import { DeveloperWorkspaceScreen } from '../features/workspaces/developer/developer-screen.js';
import { EducationWorkspaceScreen } from '../features/workspaces/education/education-screen.js';
import { EventsWorkspaceScreen } from '../features/workspaces/events/events-screen.js';
import { FamilyWorkspace } from '../features/workspaces/family/family-workspace.js';
import { FinanceWorkspace } from '../features/workspaces/finance/finance-workspace.js';
import { HealthWorkspaceScreen } from '../features/workspaces/health/health-screen.js';
import { IndustryWorkspaceScreen } from '../features/workspaces/industry/industry-screen.js';
import { OfficeWorkspaceScreen } from '../features/workspaces/office/office-screen.js';
import { PersonalWorkspaceScreen } from '../features/workspaces/personal/personal-screen.js';
import { PropertyWorkspaceScreen } from '../features/workspaces/property/property-screen.js';
import { ShoppingWorkspace } from '../features/workspaces/shopping/shopping-workspace.js';
import { StartupWorkspaceScreen } from '../features/workspaces/startup/startup-screen.js';
import { SubscriptionsWorkspace } from '../features/workspaces/subscriptions/subscriptions-workspace.js';
import { TradingWorkspaceScreen } from '../features/workspaces/trading/trading-screen.js';
import { TravelWorkspace } from '../features/workspaces/travel/travel-workspace.js';
import { VehiclesWorkspaceScreen } from '../features/workspaces/vehicles/vehicles-screen.js';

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
