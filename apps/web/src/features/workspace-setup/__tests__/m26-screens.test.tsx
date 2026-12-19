// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PersonalWorkspaceScreen } from '../../workspaces/personal/personal-screen.js';
import { OfficeWorkspaceScreen } from '../../workspaces/office/office-screen.js';
import { StartupWorkspaceScreen } from '../../workspaces/startup/startup-screen.js';
import { IndustryWorkspaceScreen } from '../../workspaces/industry/industry-screen.js';
import { TradingWorkspaceScreen } from '../../workspaces/trading/trading-screen.js';
import { PropertyWorkspaceScreen } from '../../workspaces/property/property-screen.js';
import { VehiclesWorkspaceScreen } from '../../workspaces/vehicles/vehicles-screen.js';
import { HealthWorkspaceScreen } from '../../workspaces/health/health-screen.js';
import { EducationWorkspaceScreen } from '../../workspaces/education/education-screen.js';
import { EventsWorkspaceScreen } from '../../workspaces/events/events-screen.js';
import { DeveloperWorkspaceScreen } from '../../workspaces/developer/developer-screen.js';
import { VaultsScreen } from '../../vaults/vaults-screen.js';
import { WorkspaceSetupScreen } from '../workspace-setup-screen.js';

afterEach(cleanup);

const usd = (amountMinor: number) => ({ amountMinor, currency: 'USD' });
const fileMonitor = {
  name: 'workspace-file-import',
  lastImportAt: '2026-12-19T08:00:00.000Z',
  intervalDays: 7,
  nowIso: '2026-12-19T12:00:00.000Z',
};
type Status = 'loading' | 'error' | 'empty' | 'success';

const screensUnderTest: { name: string; renderScreen: (status: Status) => void }[] = [
  {
    name: 'Personal and documents',
    renderScreen: (status) =>
      render(<PersonalWorkspaceScreen monitor={fileMonitor} status={status} documents={[]} />),
  },
  {
    name: 'Office',
    renderScreen: (status) =>
      render(
        <OfficeWorkspaceScreen
          monitor={fileMonitor}
          status={status}
          busyBlocks={[]}
          meetings={[]}
          reimbursements={[]}
          nowIso="2026-12-19T00:00:00.000Z"
        />,
      ),
  },
  {
    name: 'Startup and founder',
    renderScreen: (status) =>
      render(
        <StartupWorkspaceScreen
          monitor={fileMonitor}
          status={status}
          postedBalance={usd(0)}
          committed={[]}
          invoices={[]}
          payroll={[]}
          runwayRows={[]}
          nowIso="2026-12-19"
        />,
      ),
  },
  {
    name: 'Industry',
    renderScreen: (status) =>
      render(
        <IndustryWorkspaceScreen
          monitor={fileMonitor}
          status={status}
          parts={[]}
          lossPerDay={null}
          downtimeDays={{ low: 1, base: 3, high: 7 }}
          axes={[]}
          readings={[]}
          maintenance={[]}
          signOff={null}
          nowIso="2026-12-19T00:00:00.000Z"
        />,
      ),
  },
  {
    name: 'Trading and investments',
    renderScreen: (status) =>
      render(
        <TradingWorkspaceScreen
          monitor={fileMonitor}
          status={status}
          totalValue={usd(0)}
          holdings={[]}
          journal={[]}
          alerts={[]}
        />,
      ),
  },
  {
    name: 'Property',
    renderScreen: (status) =>
      render(
        <PropertyWorkspaceScreen
          monitor={fileMonitor}
          status={status}
          calendar={[]}
          rentRows={[]}
          repairs={[]}
        />,
      ),
  },
  {
    name: 'Vehicles',
    renderScreen: (status) =>
      render(
        <VehiclesWorkspaceScreen
          monitor={fileMonitor}
          status={status}
          fuel={null}
          service={null}
          insurance={null}
          distance={0}
          odometerConfirmed={false}
          serviceOptions={[]}
          providerTerms=""
          reminders={[]}
        />,
      ),
  },
  {
    name: 'Health',
    renderScreen: (status) =>
      render(<HealthWorkspaceScreen status={status} appointments={[]} documents={[]} reminders={[]} />),
  },
  {
    name: 'Education',
    renderScreen: (status) =>
      render(
        <EducationWorkspaceScreen
          monitor={fileMonitor}
          status={status}
          dates={[]}
          studyBlocks={[]}
          courses={[]}
          fundingTarget={usd(0)}
          fundingSaved={usd(0)}
          feeReceiptAttached={false}
        />,
      ),
  },
  {
    name: 'Events and long-term plans',
    renderScreen: (status) =>
      render(
        <EventsWorkspaceScreen
          monitor={fileMonitor}
          status={status}
          milestones={[]}
          vendorQuotes={[]}
          budget={usd(0)}
          dependencies={[]}
          scenarios={[]}
          nowIso="2026-12-19"
        />,
      ),
  },
  {
    name: 'Developer and research',
    renderScreen: (status) =>
      render(
        <DeveloperWorkspaceScreen
          status={status}
          repositoryChosen={false}
          diffFiles={[]}
          proposal={null}
          contradictions={[]}
          verdict={null}
          outcomeChecked={false}
        />,
      ),
  },
  {
    name: 'Vaults',
    renderScreen: (status) =>
      render(
        <VaultsScreen
          status={status}
          vaults={[]}
          onRevokeGrant={async () => ({ invalidated: [], copiesLeft: [] })}
        />,
      ),
  },
  {
    name: 'Workspace setup',
    renderScreen: (status) =>
      render(<WorkspaceSetupScreen status={status} onCreate={async () => undefined} />),
  },
];

describe('M26 screen states, accessibility and narrow layout', () => {
  it('every screen builds loading, error, empty and success states', () => {
    for (const item of screensUnderTest) {
      cleanup();
      item.renderScreen('loading');
      expect(screen.getByText(/^Loading$|^Preparing the proposal…$/)).toBeTruthy();

      cleanup();
      item.renderScreen('error');
      expect(screen.getByText(/Could not load|Could not create/)).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();

      cleanup();
      item.renderScreen('empty');
      expect(screen.getByText(/Nothing|Name the workspace/)).toBeTruthy();

      cleanup();
      item.renderScreen('success');
      expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
      expect(
        document.body.querySelector(
          'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])',
        )?.textContent,
      ).toBe('Skip to content');
    }
  });

  it('axe finds no violation on any success screen', async () => {
    for (const item of screensUnderTest) {
      cleanup();
      item.renderScreen('success');
      const results = await axe.run(document.body);
      expect(results.violations, `${item.name}: ${JSON.stringify(results.violations)}`).toEqual([]);
    }
  });

  it('keyboard order is stable at 375 px and 768 px for every success screen', async () => {
    for (const item of screensUnderTest) {
      const orders: string[] = [];
      for (const width of [375, 768]) {
        Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
        cleanup();
        item.renderScreen('success');
        const focusable = Array.from(
          document.body.querySelectorAll(
            'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])',
          ),
        ).map((el) => el.textContent?.trim() ?? el.getAttribute('aria-label') ?? '');
        orders.push(JSON.stringify(focusable));
      }
      expect(orders[0], item.name).toBe(orders[1]);
    }
  });
});

describe('workspace-specific rules', () => {
  it('a stale file-based monitor asks for a newer file and never claims all clear', () => {
    render(
      <IndustryWorkspaceScreen
        monitor={{
          name: 'factory-import',
          lastImportAt: '2026-12-01T08:00:00.000Z',
          intervalDays: 7,
          nowIso: '2026-12-19T12:00:00.000Z',
        }}
        status="success"
        parts={[]}
        lossPerDay={null}
        downtimeDays={{ low: 1, base: 3, high: 7 }}
        axes={[]}
        readings={[]}
        maintenance={[]}
        signOff={null}
        nowIso="2026-12-19T12:00:00.000Z"
      />,
    );

    expect(screen.getByText(/Last import: 2026-12-01/)).toBeTruthy();
    expect(
      screen.getByText(/This import is from 2026-12-01\. Add a newer file to check again\./),
    ).toBeTruthy();
    expect(screen.queryByText(/all clear/i)).toBeNull();
  });

  it('personal masks identity numbers and always references the original renewal page state', () => {
    render(
      <PersonalWorkspaceScreen
        monitor={fileMonitor}
        status="success"
        documents={[
          {
            id: 'doc-passport',
            title: 'Passport',
            kind: 'identity',
            expiryDate: '2027-01-15',
            officialPageUrl: 'https://www.gov.example/renew',
            identityNumber: 'X1234567',
            reminderAt: null,
            attachedNewDocument: false,
            markedLapsed: false,
          },
        ]}
      />,
    );
    expect(screen.queryByText(/X1234567/)).toBeNull();
    expect(screen.getByText(/••••4567/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Original renewal page' })).toBeTruthy();
    expect(screen.getByText(/identity documents use fixed views only/i)).toBeTruthy();
  });

  it('office shares busy times only and hands off rather than sends drafts', () => {
    render(
      <OfficeWorkspaceScreen
        monitor={fileMonitor}
        status="success"
        busyBlocks={[{ start: '2026-12-20T10:00:00.000Z', end: '2026-12-20T11:00:00.000Z' }]}
        meetings={[
          { id: 'm1', title: 'One', start: '2026-12-20T10:00:00.000Z', end: '2026-12-20T10:30:00.000Z' },
          { id: 'm2', title: 'Two', start: '2026-12-20T10:15:00.000Z', end: '2026-12-20T11:00:00.000Z' },
        ]}
        reimbursements={[
          { id: 'claim-1', claimDate: '2026-11-01', amount: usd(50000), matchedPaymentRowId: null },
        ]}
        nowIso="2026-12-19T00:00:00.000Z"
      />,
    );
    expect(screen.getByText('Busy times only. Titles and attendees are not shared.')).toBeTruthy();
    expect(screen.getByText(/Meeting conflict/)).toBeTruthy();
    expect(screen.getByText(/overdue/i)).toBeTruthy();
    expect(screen.getByText(/handed off/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^send/i })).toBeNull();
  });

  it('startup keeps outstanding invoices out of cash and shows the runway period rows', () => {
    render(
      <StartupWorkspaceScreen
        monitor={fileMonitor}
        status="success"
        postedBalance={usd(100000)}
        committed={[usd(20000)]}
        invoices={[{ id: 'invoice-1', amount: usd(900000), dueDate: '2026-12-01', paidMinor: 0 }]}
        payroll={[{ id: 'payroll-1', date: '2026-12-31', amount: usd(20000) }]}
        runwayRows={[{ month: '2026-11', netOutflowMinor: 20000 }]}
        nowIso="2026-12-19"
      />,
    );
    expect(screen.getByText('Not counted as cash')).toBeTruthy();
    expect(screen.getByText('80,000 minor units available')).toBeTruthy();
    expect(screen.getByText('2026-11')).toBeTruthy();
    expect(screen.getByText(/payroll is released outside the app/i)).toBeTruthy();
  });

  it('industry shows downtime low/base/high, unknown fit and no machine command control', () => {
    render(
      <IndustryWorkspaceScreen
        monitor={fileMonitor}
        status="success"
        parts={[{ id: 'part-1', name: 'Pump coupling', specification: '30 mm bore' }]}
        lossPerDay={usd(100000)}
        downtimeDays={{ low: 1, base: 3, high: 7 }}
        axes={[{ space: 100, item: null, margin: 5 }]}
        readings={[]}
        maintenance={[{ id: 'maint-1', task: 'Inspect coupling', dueDate: '2026-12-20' }]}
        signOff={null}
        nowIso="2026-12-19T00:00:00.000Z"
      />,
    );
    expect(screen.getByText(/Low:/).textContent).toContain('1,000.00 USD');
    expect(screen.getByText(/Base:/).textContent).toContain('3,000.00 USD');
    expect(screen.getByText(/High:/).textContent).toContain('7,000.00 USD');
    expect(screen.getByText('Unknown fit')).toBeTruthy();
    expect(screen.getByText('A qualified person checks compatibility.')).toBeTruthy();
    expect(screen.getByText('The draft is handed off. It is never sent by the app.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /start|stop|command/i })).toBeNull();
  });

  it('property keeps rent received apart and does not judge a tenant', () => {
    render(
      <PropertyWorkspaceScreen
        monitor={fileMonitor}
        status="success"
        calendar={[{ id: 'cal-1', label: 'Lease renewal', date: '2027-01-01' }]}
        rentRows={[
          {
            id: 'rent-1',
            month: '2026-12',
            due: usd(100000),
            received: usd(60000),
            matchedStatementRowId: null,
          },
        ]}
        repairs={[{ id: 'repair-1', title: 'Kitchen tap', state: 'open' }]}
      />,
    );
    expect(screen.getByText(/40,000 minor units open/)).toBeTruthy();
    expect(screen.getByText(/No judgement is made about a tenant/)).toBeTruthy();
    expect(screen.getByText(/handed off/i)).toBeTruthy();
  });

  it('vehicles computes running cost only after actual mileage is confirmed', () => {
    render(
      <VehiclesWorkspaceScreen
        monitor={fileMonitor}
        status="success"
        fuel={usd(100000)}
        service={usd(50000)}
        insurance={usd(50000)}
        distance={20000}
        odometerConfirmed={true}
        serviceOptions={[
          { id: 'svc-1', provider: 'Service centre', amount: usd(50000), terms: 'Parts extra' },
        ]}
        providerTerms="Provider terms from the insurance document"
        reminders={[{ id: 'veh-rem-1', label: 'Insurance renewal', date: '2027-01-01' }]}
      />,
    );
    expect(screen.getByText(/10 minor units per distance unit/)).toBeTruthy();
    expect(screen.getByText(/Confirm the actual mileage/)).toBeTruthy();
    expect(screen.getByText('Provider terms from the insurance document')).toBeTruthy();
  });

  it('education shows the funding gap and tells the owner to confirm dates with the source', () => {
    render(
      <EducationWorkspaceScreen
        monitor={fileMonitor}
        status="success"
        dates={[{ id: 'edu-date-1', label: 'Exam', date: '2027-02-01', source: 'Official exam page' }]}
        studyBlocks={[{ id: 'study-1', label: 'Revision', start: '2027-01-10', end: '2027-01-20' }]}
        courses={[{ id: 'course-1', name: 'Course A', amount: usd(200000), source: 'Course page' }]}
        fundingTarget={usd(200000)}
        fundingSaved={usd(150000)}
        feeReceiptAttached={false}
      />,
    );
    expect(screen.getByText(/50,000 minor units remaining/)).toBeTruthy();
    expect(screen.getByText(/Confirm dates with the source/)).toBeTruthy();
    expect(screen.getByText(/Student records stay private/)).toBeTruthy();
  });

  it('events keeps estimates and contracts apart and keeps locked commitments', () => {
    render(
      <EventsWorkspaceScreen
        monitor={fileMonitor}
        status="success"
        milestones={[{ id: 'mile-1', label: 'Venue deposit', date: '2027-01-05', locked: true }]}
        vendorQuotes={[
          {
            id: 'quote-estimate',
            vendor: 'Vendor A',
            amount: usd(100000),
            validUntil: '2027-01-01',
            isContract: false,
          },
          {
            id: 'quote-contract',
            vendor: 'Vendor B',
            amount: usd(120000),
            validUntil: null,
            isContract: true,
          },
        ]}
        budget={usd(500000)}
        dependencies={[{ id: 'dep-1', label: 'Venue before catering' }]}
        scenarios={[{ id: 'scn-1', label: 'Base capacity', capacity: 100 }]}
        nowIso="2026-12-19"
      />,
    );
    expect(screen.getByText('Estimate')).toBeTruthy();
    expect(screen.getByText('Contract')).toBeTruthy();
    expect(screen.getByText('Locked')).toBeTruthy();
    expect(screen.getByText(/380,000 minor units remaining/)).toBeTruthy();
  });

  it('developer is read-only at first and seals the proposal before the verdict', () => {
    render(
      <DeveloperWorkspaceScreen
        status="success"
        repositoryChosen={true}
        diffFiles={['packages/core/src/calc/calc.ts']}
        proposal={{
          text: 'Use the existing calculation',
          capturedAt: '2026-12-19T09:00:00.000Z',
          verdictRecordedAt: null,
        }}
        contradictions={[{ id: 'contra-1', label: 'Two evidence notes disagree' }]}
        verdict={null}
        outcomeChecked={false}
      />,
    );
    expect(screen.getByText(/read only/i)).toBeTruthy();
    expect(screen.getByText(/sealed before the verdict/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /open pull request/i })).toBeNull();
    expect(screen.getByText(/draft pull request remains a draft/i)).toBeTruthy();
  });
});

describe('Vaults', () => {
  it('shows one selected vault detail from the vault list', () => {
    render(
      <VaultsScreen
        status="success"
        vaults={[
          {
            id: 'vault-1',
            name: 'Owner vault',
            reviewPassedAt: null,
            storedFields: [],
            grants: [],
            connectors: [],
            lastSuccessfulCheck: null,
          },
          {
            id: 'vault-2',
            name: 'Work vault',
            reviewPassedAt: '2026-12-01',
            storedFields: ['office'],
            grants: [],
            connectors: [],
            lastSuccessfulCheck: '2026-12-19T08:00:00.000Z',
          },
        ]}
        onRevokeGrant={async () => ({ invalidated: [], copiesLeft: [] })}
      />,
    );

    expect(screen.getAllByText('Owner vault').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Work vault' }));
    expect(screen.getByText('Stored fields: office')).toBeTruthy();
    expect(screen.getByText('Vault review: passed on 2026-12-01')).toBeTruthy();
  });

  it('revoke asks once, reports invalidations and lists copies that already left the device', async () => {
    const onRevokeGrant = vi.fn(async () => ({
      invalidated: ['plan-1', 'alert-1'],
      copiesLeft: ['handoff-1'],
    }));
    render(
      <VaultsScreen
        status="success"
        vaults={[
          {
            id: 'vault-1',
            name: 'Owner vault',
            reviewPassedAt: null,
            storedFields: ['documents'],
            grants: [
              {
                id: 'grant-1',
                field: 'busy_intervals',
                purpose: 'plan around work',
                expiresAt: '2027-01-01T00:00:00.000Z',
              },
            ],
            connectors: [],
            lastSuccessfulCheck: null,
          },
        ]}
        onRevokeGrant={onRevokeGrant}
      />,
    );

    expect(screen.getByText('No connectors. Your own files are the working path.')).toBeTruthy();
    expect(
      screen.getByText('Vault review: not passed yet. Do not add real family, finance or health records.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Revoke' }));
    expect(
      screen.getByText('Revoke this grant? Plans and alerts that used it will be marked invalid.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke' }));
    await screen.findByText('Revoked. 2 plans and alerts were marked invalid.');
    expect(screen.getByText('plan-1')).toBeTruthy();
    expect(screen.getByText('alert-1')).toBeTruthy();
    expect(screen.getByText('Copies that already left this device:')).toBeTruthy();
    expect(screen.getByText('handoff-1')).toBeTruthy();
  });

  it('a failed revoke reports that nothing changed', async () => {
    render(
      <VaultsScreen
        status="success"
        vaults={[
          {
            id: 'vault-1',
            name: 'Owner vault',
            reviewPassedAt: null,
            storedFields: ['documents'],
            grants: [
              {
                id: 'grant-1',
                field: 'busy_intervals',
                purpose: 'plan around work',
                expiresAt: '2027-01-01T00:00:00.000Z',
              },
            ],
            connectors: [],
            lastSuccessfulCheck: null,
          },
        ]}
        onRevokeGrant={async () => {
          throw new Error('revoke failed');
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Revoke' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke' }));
    expect(await screen.findByText('Could not revoke this grant. Nothing was changed.')).toBeTruthy();
  });
});

describe('Workspace setup words', () => {
  it('names every template in title case and shows the proposal on kit cards', () => {
    render(<WorkspaceSetupScreen onCreate={() => undefined} />);
    const options = Array.from(screen.getByRole('combobox').querySelectorAll('option')).map(
      (o) => o.textContent,
    );
    expect(options).toContain('Personal');
    expect(options).toContain('Custom');
    expect(options.every((word) => word !== null && /^[A-Z]/.test(word))).toBe(true);
    fireEvent.change(screen.getByRole('textbox', { name: 'Workspace name' }), { target: { value: 'Home' } });
    fireEvent.click(screen.getByRole('button', { name: 'Prepare proposal' }));
    const schema = screen.getByRole('region', { name: 'Proposed schema' });
    expect(schema.className).toContain('lo-card');
    expect(schema.getAttribute('style')).toBeNull();
    expect(screen.getByText('Due dates')).toBeTruthy();
    expect(screen.getByText('Custom record freshness')).toBeTruthy();
  });
});
