// @vitest-environment jsdom
import '../../components/ui/__tests__/dom-setup.js';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TooltipProvider } from '../../components/ui/tooltip.js';
import { PrivateDisplayContext } from '../../private-display.js';
import { ThreadProvider } from '../thread-context.js';
import { OpenUiBlock } from '../parts/openui-part.js';
import { AppMessage } from '../thread/messages.js';
import { CASE_ID, casePayload, envelope, OFFER_ID, partId, routeTransport, THREAD_ID, workspace } from './fixtures.js';

// A generated board in the thread: the program the server validated is validated again in the
// page against the IDs the case pipeline allowed (the case, its offers and its options), so a
// real board renders instead of falling back to the Standard view.

afterEach(cleanup);

function renderBlock(program: string, postedAt?: string) {
  const transport = routeTransport({ [`/v1/cases/${CASE_ID}`]: envelope(casePayload()) });
  return render(
    <PrivateDisplayContext.Provider value={false}>
      <TooltipProvider>
        <ThreadProvider transport={transport} threadId={THREAD_ID} caseId={CASE_ID} workspaces={[workspace()]} openBoard={() => {}} openReceipt={() => {}}>
          <main>
            <OpenUiBlock part={{ id: partId(), kind: 'openui', caseId: CASE_ID, group: 'core', program }} {...(postedAt !== undefined ? { postedAt } : {})} />
          </main>
        </ThreadProvider>
      </TooltipProvider>
    </PrivateDisplayContext.Provider>,
  );
}

const board = (options: string) => `mirrorOp = Opinion("insufficient_history", ["No comparable decisions yet"], [])
advisorOp = Opinion("repair", ["Repair keeps the envelope intact"], [])
challengerOp = Opinion("abstain", ["Nothing is missing"], [])
columns = OpinionColumns(mirrorOp, advisorOp, challengerOp)
offer = OfferCard("${OFFER_ID}")
bar = DecisionBar("${CASE_ID}", [${options}])
root = Screen("Repair or replace the dishwasher", [columns, offer, bar])
`;

describe('generated board in a thread', () => {
  it('renders a program that names the case, its offer and its options', async () => {
    renderBlock(board('"repair", "replace", "wait"'));
    expect(await screen.findByText('Repair keeps the envelope intact')).toBeTruthy();
    // The offer card loads its record from the stored case, not from the program.
    expect(await screen.findByText('Appliance Mart, new')).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Repair' })).toBeTruthy();
    expect(screen.queryByText('Standard view')).toBeNull();
  });

  it('falls back to the Standard view when the program names an option the case does not have', async () => {
    renderBlock(board('"repair", "lease"'));
    expect(await screen.findByText('Standard view')).toBeTruthy();
  });

  // QA 0.1.0: the stances in a board are fixed when it is made; a figure saved afterwards must
  // not leave an Advisor line that contradicts the Opinions tab without saying so.
  it('says the board was made before later figures when the case changed after it was posted', async () => {
    renderBlock(board('"repair", "replace", "wait"'), '2026-12-01T00:00:00.000Z');
    expect(await screen.findByText(/made before your latest figures/i)).toBeTruthy();
  });

  it('says nothing about age when nothing changed after the board was posted', async () => {
    renderBlock(board('"repair", "replace", "wait"'), '2030-01-01T00:00:00.000Z');
    expect(await screen.findByText('Repair keeps the envelope intact')).toBeTruthy();
    expect(screen.queryByText(/made before your latest figures/i)).toBeNull();
  });

  // Found on the patched desktop build: the case is written while the reply runs, after the
  // message's createdAt, so a fresh board said it was out of date. The reply's finish time counts.
  it('a board in a reply that finished after the case was written is not marked out of date', async () => {
    const transport = routeTransport({ [`/v1/cases/${CASE_ID}`]: envelope(casePayload()) });
    render(
      <PrivateDisplayContext.Provider value={false}>
        <TooltipProvider>
          <ThreadProvider transport={transport} threadId={THREAD_ID} caseId={CASE_ID} workspaces={[workspace()]} openBoard={() => {}} openReceipt={() => {}}>
            <main>
              <AppMessage
                message={{
                  id: 'msg_01ARZ3NDEKTSV4RRFFQ69G5FAV', threadId: THREAD_ID, seq: 2, role: 'app', status: 'complete', origin: 'reply', replyTo: null, requestId: 'r1',
                  parts: [{ id: partId(), kind: 'openui', caseId: CASE_ID, group: 'core', program: board('"repair", "replace", "wait"') }],
                  createdAt: '2026-12-19T08:00:00Z', updatedAt: '2026-12-19T11:00:00Z',
                } as never}
                allowModelText={false} onChoose={async () => null} onRetry={async () => null} latest
              />
            </main>
          </ThreadProvider>
        </TooltipProvider>
      </PrivateDisplayContext.Provider>,
    );
    expect(await screen.findByText('Repair keeps the envelope intact')).toBeTruthy();
    expect(screen.queryByText(/made before your latest figures/i)).toBeNull();
  });
});
