// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Case } from '@lifeos/contracts';
import { envelope, routeTransport } from '../chat/__tests__/fixtures.js';
import { PrivateDisplayContext } from '../private-display.js';
import { AgentProgress } from '../features/progress/agent-progress.js';
import { Compare } from '../features/first-case/compare.js';
import { PlanImpact, sliderStepMinor } from '../features/first-case/plan-impact.js';
import { MarketCurrencyForm, currencyForMarket } from '../chat/cards/market-currency-form.js';
import { AttachmentTiles } from '../chat/composer/attachment-tiles.js';
import { INVOICE_READER_HELP_URL, INVOICE_READER_NOT_SET_UP } from '../chat/copy.js';
import { PreferencesForm } from '../views/preferences-form.js';
import { toListItem } from '../views/nav-views.js';
import { stepsFromCalls } from '../views/case/receipt-tab.js';
import { QuoteForm } from '../views/case/case-inputs.js';
import { STORE_NOT_GIVEN } from '../views/case/offer-form.js';
import { casePayload } from '../chat/__tests__/fixtures.js';
import type { CasePayload } from '../views/case/case-data.js';
import { formPrefill } from '@lifeos/core';

// The acceptance run of the released 0.1.0 Windows build: what it found, item by item.

afterEach(cleanup);

const STAMP = '2026-12-19T09:00:00Z';

describe('4. a case is named by its short title in every list', () => {
  it('the Cases list does not show the whole first message with its amounts', () => {
    const c = {
      id: `case_${'1'.repeat(26)}`, workspaceId: `ws_${'3'.repeat(26)}`, template: 'repair_or_replace', state: 'open',
      objective: 'Our washing machine stopped draining. The repair shop quoted ₹6,500 to replace the drain pump.',
      currency: 'INR', lockedItemIds: [], missing: [], vaultId: `vault_${'2'.repeat(26)}`, revision: 1, createdAt: STAMP, updatedAt: STAMP,
    } as unknown as Case;
    expect(toListItem(c, new Map()).title).toBe('Our washing machine stopped draining');
  });
});

describe('5. Settings masks the spend cap under private display', () => {
  it('shows neither the saved cap nor its figure in the field', async () => {
    const transport = routeTransport({ '/v1/settings': envelope({ APP_MARKET: 'IN', APP_CURRENCY: 'INR', MONID_MAX_COST: 0.5 }) });
    const { container } = render(
      <PrivateDisplayContext.Provider value={true}>
        <PreferencesForm transport={transport} />
      </PrivateDisplayContext.Provider>,
    );
    await waitFor(() => expect((screen.getByLabelText('Market (two letters)') as HTMLInputElement).value).toBe('IN'));
    expect(container.textContent).not.toContain('0.5');
    const cap = screen.getByLabelText('Monid spend cap per lookup (USD)') as HTMLInputElement;
    expect(cap.getAttribute('value')).toBeNull();
    expect(cap.hasAttribute('data-private')).toBe(true);
  });
});

describe('6. the cheapest complete offer names the item and price, not an empty store', () => {
  const base = { condition: 'new', currency: 'INR', observedAt: STAMP, incomplete: false, excluded: false, possibleVariantMatch: false };

  it('leaves out a store the owner did not give', () => {
    render(<Compare offers={[{ ...base, id: 'offer_a', store: STORE_NOT_GIVEN, model: 'Front loader 8 kg', amountMinor: 3_200_000 }]} program={null} />);
    const line = screen.getByTestId('cheapest').textContent ?? '';
    expect(line).toContain('Front loader 8 kg');
    expect(line).toContain('32,000');
    expect(line).not.toContain(STORE_NOT_GIVEN);
  });

  it('names the store when there is one', () => {
    render(<Compare offers={[{ ...base, id: 'offer_a', store: 'Croma', model: 'Front loader 8 kg', amountMinor: 3_200_000 }]} program={null} />);
    expect(screen.getByTestId('cheapest').textContent).toContain('Croma');
  });
});

describe('7. the Receipt progress table reads as steps', () => {
  const call = (over: Record<string, unknown>) => ({
    id: 'c1', destination: 'model', provider: 'local_model', endpoint: 'http://127.0.0.1:11434/v1/chat/completions',
    fieldsSent: ['model'], notSent: [], at: STAMP, latencyMs: 5, billedCostUsd: null, status: 'ok', ...over,
  });

  it('names each step, shows the local time and the model', () => {
    const [screenStep, draftStep, readStep] = stepsFromCalls(
      [call({ purpose: 'screen', model: 'lifeos-screen' }), call({ id: 'c2', purpose: 'draft', model: 'lifeos-draft' }), call({ id: 'c3', purpose: 'read_message' })] as never,
      'Asia/Kolkata',
    );
    expect(screenStep).toMatchObject({ step: 'Board layout', checkedAt: '19 Dec 2026, 14:30', model: 'lifeos-screen', status: 'done' });
    expect(draftStep).toMatchObject({ step: 'Draft written', model: 'lifeos-draft' });
    expect(readStep).toMatchObject({ step: 'Message read', model: null });
    expect(stepsFromCalls([call({ destination: 'monid', provider: 'monid', endpoint: '/v1/lookup' })] as never)[0]?.step).toBe('Price lookup');
  });

  it('fills the Status column and shows the model next to the owner', () => {
    const steps = stepsFromCalls([call({ purpose: 'screen', model: 'lifeos-screen' })] as never, 'UTC');
    render(<AgentProgress steps={steps} />);
    const row = screen.getByTestId('progress-step-c1');
    const cells = within(row).getAllByRole('cell');
    expect(within(row).getByRole('rowheader').textContent).toBe('Board layout');
    expect(row.textContent).toContain('lifeos-screen');
    expect(cells[cells.length - 1]?.textContent).toBe('Done');
  });
});

describe('8. small items', () => {
  it('the currency starts from the market', () => {
    expect(currencyForMarket('IN')).toBe('INR');
    expect(currencyForMarket('DE')).toBe('EUR');
    expect(currencyForMarket('US')).toBe('USD');
    expect(currencyForMarket('ZZ')).toBe('');
    const transport = routeTransport({});
    render(<MarketCurrencyForm transport={transport} />);
    const market = screen.getByRole('textbox', { name: /^Market/ }) as HTMLInputElement;
    const currency = screen.getByRole('textbox', { name: /^Currency/ }) as HTMLInputElement;
    expect(currency.value).toBe(currencyForMarket(market.value));
    fireEvent.change(market, { target: { value: 'GB' } });
    expect(currency.value).toBe('GBP');
    // A currency the owner typed is theirs: a later market change leaves it.
    fireEvent.change(currency, { target: { value: 'USD' } });
    fireEvent.change(market, { target: { value: 'IN' } });
    expect(currency.value).toBe('USD');
  });

  it('one arrow press on the plan slider moves a sensible amount, not one rupee', () => {
    expect(sliderStepMinor(4_800_000)).toBe(20_000);
    expect(sliderStepMinor(90_000)).toBe(500);
    expect(sliderStepMinor(0)).toBe(100);
    const labeled = (n: number) => ({ value: { amountMinor: n, currency: 'INR' }, label: 'observed' as const, at: STAMP });
    render(
      <PlanImpact
        input={{
          currency: 'INR', envelope: { amountMinor: 4_000_000, currency: 'INR' }, tightMargin: { amountMinor: 0, currency: 'INR' }, trip: [],
          repairQuote: null, replacement: { price: labeled(3_200_000), delivery: labeled(0), installation: labeled(0), discount: labeled(0) }, now: '2026-12-19',
        }}
      />,
    );
    expect(screen.getByRole('slider', { name: 'Replacement price' }).getAttribute('step')).toBe('20000');
  });

  it('the invoice-reader message links to the README section', () => {
    render(<AttachmentTiles items={[{ localId: 'a', name: 'invoice.png', mime: 'image/png', state: 'failed', message: INVOICE_READER_NOT_SET_UP }]} onRemove={() => {}} onRetry={() => {}} />);
    const link = screen.getByRole('link', { name: /Invoice reading/ });
    expect(INVOICE_READER_HELP_URL).toBe('https://github.com/gnanam1990/life-os#invoice-reading');
    expect(link.getAttribute('href')).toBe(INVOICE_READER_HELP_URL);
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
  });
});

describe('2. a typed invoice fills the repair quote form', () => {
  it('starts with the amount and the work, and names the vendor and the invoice date', () => {
    const data = casePayload() as unknown as CasePayload;
    const prefill = formPrefill('Invoice from Sample Appliance Service dated 20 December 2026: drain pump replacement, total 6500 INR.', '2026-12-20');
    render(<QuoteForm transport={routeTransport({})} data={{ ...data, case: { ...data.case, currency: 'INR' } }} reload={() => {}} prefill={prefill} />);
    expect((screen.getByLabelText(/Quote \(INR\)/) as HTMLInputElement).value).toBe('6500');
    expect((screen.getByLabelText(/Includes/) as HTMLInputElement).value).toBe('drain pump replacement');
    const form = screen.getByRole('form', { name: 'Repair quote' });
    expect(form.textContent).toContain('Sample Appliance Service');
    expect(form.textContent).toContain('20 Dec 2026');
  });
});
