// @vitest-environment jsdom
import '../../components/ui/__tests__/dom-setup.js';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TooltipProvider } from '../../components/ui/tooltip.js';
import { PrivateDisplayContext } from '../../private-display.js';
import { ThreadProvider } from '../thread-context.js';
import { OpenUiBlock } from '../parts/openui-part.js';
import { CASE_ID, casePayload, envelope, OFFER_ID, partId, routeTransport, THREAD_ID, workspace } from './fixtures.js';

// A generated board in the thread: the program the server validated is validated again in the
// page against the IDs the case pipeline allowed (the case, its offers and its options), so a
// real board renders instead of falling back to the Standard view.

afterEach(cleanup);

function renderBlock(program: string) {
  const transport = routeTransport({ [`/v1/cases/${CASE_ID}`]: envelope(casePayload()) });
  return render(
    <PrivateDisplayContext.Provider value={false}>
      <TooltipProvider>
        <ThreadProvider transport={transport} threadId={THREAD_ID} caseId={CASE_ID} workspaces={[workspace()]} openBoard={() => {}} openReceipt={() => {}}>
          <main>
            <OpenUiBlock part={{ id: partId(), kind: 'openui', caseId: CASE_ID, group: 'core', program }} />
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
});
