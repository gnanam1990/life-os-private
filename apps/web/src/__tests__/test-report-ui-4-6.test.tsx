// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { envelope, failure, routeTransport, workspace } from '../chat/__tests__/fixtures.js';
import { AttachmentTiles } from '../chat/composer/attachment-tiles.js';
import { Composer } from '../chat/composer/composer.js';
import { ThreadProvider } from '../chat/thread-context.js';
import { INVOICE_READER_NOT_SET_UP } from '../chat/copy.js';
import { Compare } from '../features/first-case/compare.js';

// Test report round, items 4 and 6: the failed-import tile gives a way to type the fields, and
// the compare table names the item and shows total, completeness and rank on each row.

afterEach(cleanup);

const failed = { localId: 'a', name: 'invoice.png', mime: 'image/png', state: 'failed' as const, message: INVOICE_READER_NOT_SET_UP };

function pasteImage(): void {
  const file = new File(['x'], 'photo.png', { type: 'image/png' });
  fireEvent.paste(screen.getByRole('textbox', { name: 'Message' }), { clipboardData: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => file }], files: [file] } });
}

describe('4. a failed invoice read offers manual entry', () => {
  it('the error text is not held in a narrow column', () => {
    render(<AttachmentTiles items={[failed]} onRemove={() => {}} onRetry={() => {}} onManualEntry={() => {}} />);
    const column = screen.getByRole('alert').parentElement as HTMLElement;
    expect(column.className).not.toContain('max-w-80');
    expect(column.className).toContain('flex-1');
    expect(column.className).toContain('min-w-0');
  });

  it('shows "Enter details by hand" next to Try again and reports which tile', () => {
    const onManualEntry = vi.fn();
    render(<AttachmentTiles items={[failed]} onRemove={() => {}} onRetry={() => {}} onManualEntry={onManualEntry} />);
    const alert = screen.getByRole('alert');
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeTruthy();
    fireEvent.click(within(alert).getByRole('button', { name: 'Enter details by hand' }));
    expect(onManualEntry).toHaveBeenCalledWith('a');
  });

  it('has no manual-entry button when no handler is given, nor on a tile that read', () => {
    const { rerender } = render(<AttachmentTiles items={[failed]} onRemove={() => {}} onRetry={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Enter details by hand' })).toBeNull();
    rerender(<AttachmentTiles items={[{ ...failed, state: 'ready' }]} onRemove={() => {}} onRetry={() => {}} onManualEntry={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Enter details by hand' })).toBeNull();
  });

  it('in a thread with a case, opens the board on the Capture tab and drops the failed tile', async () => {
    const transport = routeTransport({ 'POST /v1/imports': failure('NOT_SET_UP', 'not set up'), 'GET /v1/cases/case_1': envelope({ case: { id: 'case_1' }, offers: [], documents: [] }) });
    const openBoard = vi.fn();
    render(
      <ThreadProvider transport={transport} threadId="thr_1" caseId="case_1" workspaces={[]} openBoard={openBoard} openReceipt={() => {}}>
        <Composer transport={transport} workspace={workspace()} onSend={async () => true} />
      </ThreadProvider>,
    );
    pasteImage();
    fireEvent.click(await screen.findByRole('button', { name: 'Enter details by hand' }));
    expect(openBoard).toHaveBeenCalledWith('capture');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('without a case, puts the invoice field names in the message field for the owner to fill', async () => {
    const transport = routeTransport({ 'POST /v1/imports': failure('NOT_SET_UP', 'not set up') });
    render(<Composer transport={transport} workspace={workspace()} onSend={async () => true} />);
    pasteImage();
    fireEvent.click(await screen.findByRole('button', { name: 'Enter details by hand' }));
    const field = screen.getByRole('textbox', { name: 'Message' }) as HTMLTextAreaElement;
    expect(field.value).toContain('Brand:');
    expect(field.value).toContain('Model number:');
    expect(field.value).toContain('Amount paid:');
    // No figure is invented: the template holds field names only.
    expect(field.value).not.toMatch(/\d/);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('6. the compare table names the item and shows total, completeness and rank together', () => {
  const base = { condition: 'new', currency: 'INR', observedAt: '2026-12-19T09:00:00Z', incomplete: false, excluded: false, possibleVariantMatch: false };
  const offers = [
    { ...base, id: 'offer_a', store: 'Croma', model: 'Front loader 8 kg', amountMinor: 3_400_000 },
    { ...base, id: 'offer_b', store: 'Reliance', model: 'Front loader 8 kg', amountMinor: 3_200_000 },
    { ...base, id: 'offer_c', store: 'Vijay', model: 'Front loader 8 kg', amountMinor: 3_000_000, incomplete: true },
  ];

  it('has an Item column header and each row shows the item name', () => {
    render(<Compare offers={offers} program={null} />);
    const headers = screen.getAllByRole('columnheader').map((h) => h.textContent);
    expect(headers[0]).toBe('Item');
    for (const h of screen.getAllByRole('columnheader')) expect(h.getAttribute('scope')).toBe('col');
    expect(screen.getByTestId('offer-offer_a').textContent).toContain('Front loader 8 kg');
  });

  it('an item left blank reads "Not given", never an empty cell', () => {
    render(<Compare offers={[{ ...offers[0]!, model: '  ' }]} program={null} />);
    const firstCell = within(screen.getByTestId('offer-offer_a')).getAllByRole('cell')[0];
    expect(firstCell?.textContent).toBe('Not given');
  });

  it('the total cell carries the price, completeness and rank of the row', () => {
    render(<Compare offers={offers} program={null} />);
    const total = (id: string) => screen.getByTestId(`total-${id}`).textContent ?? '';
    expect(total('offer_b')).toContain('32,000');
    expect(total('offer_b')).toContain('Complete');
    expect(total('offer_b')).toContain('Rank 1 of 2');
    expect(total('offer_a')).toContain('Rank 2 of 2');
    expect(total('offer_c')).toContain('Incomplete');
    expect(total('offer_c')).toContain('Not ranked');
  });
});
