// @vitest-environment jsdom
import '../components/ui/__tests__/dom-setup.js';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { PrivateDisplayContext } from '../private-display.js';
import { Today } from '../views/today.js';
import { CasesScreen } from '../features/cases/cases-screen.js';
import { DecisionsScreen } from '../features/decisions/decisions-screen.js';
import { PlannerScreen } from '../features/planner/planner-screen.js';
import type { Transport } from '../transport.js';

// QA pass of 0.1.0: with private display on, a case title the owner typed ("... quoted ₹6,500 ...")
// showed in full on Today, Cases, Decisions and Plans. 04-UIUX-SPEC 12.1 masks case titles the
// owner typed and every amount; the real text is not in the DOM.

const TITLE = 'Our washing machine stopped draining. The repair shop quoted ₹6,500 to replace the drain pump.';

afterEach(cleanup);

function Private({ children }: { children: ReactNode }) {
  return <PrivateDisplayContext.Provider value={true}>{children}</PrivateDisplayContext.Provider>;
}

function bodyText(): string {
  return document.body.textContent ?? '';
}

const ok = (data: unknown) => ({ ok: true as const, value: { success: true, data, error: null, meta: {} } });

describe('private display hides typed case titles', () => {
  it('on Today', async () => {
    const transport = {
      get: async (path: string) =>
        path === '/v1/cases'
          ? ok({ cases: [{ id: 'case_1', workspaceId: 'ws_1', state: 'open', objective: TITLE, updatedAt: '2026-12-20T10:00:00.000Z' }] })
          : ok([{ id: 'ws_1', name: 'Home' }]),
    } as unknown as Transport;
    render(
      <Private>
        <Today transport={transport} />
      </Private>,
    );
    expect(await screen.findByText('Home')).toBeTruthy();
    expect(bodyText()).not.toContain('washing machine');
    expect(bodyText()).not.toContain('6,500');
  });

  it('on Cases', async () => {
    render(
      <Private>
        <CasesScreen
          loadCases={async () => [{ id: 'case_1', workspaceId: 'ws_1', workspaceName: 'Home', role: 'owner', state: 'open', title: TITLE, deadline: null, updatedAt: '2026-12-20T10:00:00.000Z' }]}
          visibleWorkspaceIds={['ws_1']}
        />
      </Private>,
    );
    expect(await screen.findByText('Home')).toBeTruthy();
    expect(bodyText()).not.toContain('washing machine');
  });

  it('on Decisions', () => {
    render(
      <Private>
        <DecisionsScreen
          status="success"
          decisions={[{ id: 'dec_1', caseId: 'case_1', title: TITLE, firstChoice: 'not recorded', finalChoice: 'repair', reason: 'Repair costs ₹6,500', expectedOutcome: 'not recorded', observedOutcome: null, reviewDate: null, isException: false }]}
        />
      </Private>,
    );
    expect(bodyText()).not.toContain('washing machine');
    expect(bodyText()).not.toContain('6,500');
  });

  it('on Plans', () => {
    render(
      <Private>
        <PlannerScreen status="success" days={[{ id: 'd1', date: '2027-01-15', label: '2027-01-15', locked: false, items: [`Repair quote ends: ${TITLE}`], conflictMarkers: [] }]} />
      </Private>,
    );
    expect(bodyText()).not.toContain('washing machine');
  });
});

describe('private display hides what the owner typed in a thread', () => {
  it('masks the owner message and drops its Copy button', async () => {
    const { OwnerMessage } = await import('../chat/thread/messages.js');
    const { TooltipProvider } = await import('../components/ui/tooltip.js');
    render(
      <Private>
        <TooltipProvider>
          <OwnerMessage
            message={{ id: 'msg_01ARZ3NDEKTSV4RRFFQ69G5FAV', threadId: 'thr_01ARZ3NDEKTSV4RRFFQ69G5FAV', role: 'owner', status: 'done', createdAt: '2026-12-20T10:00:00.000Z', parts: [{ id: 'part_01ARZ3NDEKTSV4RRFFQ69G5FAV', kind: 'owner_text', text: TITLE }] } as never}
          />
        </TooltipProvider>
      </Private>,
    );
    expect(bodyText()).not.toContain('washing machine');
    expect(screen.queryByRole('button', { name: /copy/i })).toBeNull();
  });
});
