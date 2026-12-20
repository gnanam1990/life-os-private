// @vitest-environment jsdom
import '../components/ui/__tests__/dom-setup.js';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { EngineInput } from '@lifeos/core';
import { PrivateDisplayContext } from '../private-display.js';
import { casePayload, id, routeTransport, type Call } from '../chat/__tests__/fixtures.js';
import { EnvelopeForm, QuoteForm, TripForm } from '../views/case/case-inputs.js';
import { OfferForm } from '../views/case/offer-form.js';
import { WatchForm } from '../views/case/watch-form.js';
import { PlanImpact } from '../features/first-case/plan-impact.js';
import { Compare } from '../features/first-case/compare.js';
import { Watchlist } from '../features/first-case/watchlist.js';
import { MinorUnits, MoneyText } from '../features/workspace-setup/screen-state.js';

// QA on public main: with private display on, the chat's figure cards ("Stored: 6,500.00 INR")
// and their number fields, and the Plan impact price field and slider, still showed real figures.
// 04-UIUX-SPEC 12: every amount is masked, the real text is not in the page, and a masked value
// cannot be revealed by focus or copy. Each figure below is seeded with a distinctive value, and
// the whole page markup (text and attributes) must carry none of them.

afterEach(cleanup);

const INR = 'INR';
const money = (major: number) => ({ amountMinor: major * 100, currency: INR });
const QUOTE = 6537;
const BUDGET = 43219;
const PRICE = 31987;
const TRIP = 12841;

/** Every way a seeded figure could be written: grouped, plain, and in minor units. */
function forms(major: number): string[] {
  return [major.toLocaleString('en-US'), String(major), String(major * 100)];
}
const SEEDED = [QUOTE, BUDGET, PRICE, TRIP].flatMap(forms);

function Private({ children }: { children: ReactNode }) {
  return <PrivateDisplayContext.Provider value={true}>{children}</PrivateDisplayContext.Provider>;
}

function expectNoSeededAmount(): void {
  const markup = document.body.outerHTML;
  const values = [...document.querySelectorAll('input')].map((el) => el.getAttribute('value') ?? '').join(' ');
  for (const figure of SEEDED) {
    expect(markup, `markup shows ${figure}`).not.toContain(figure);
    expect(values, `an input attribute holds ${figure}`).not.toContain(figure);
  }
}

const stored = casePayload({
  envelope: { id: id('env', '6'), caseId: 'case', amount: money(BUDGET), tightMargin: money(5000), revision: 1 },
  quote: { id: id('quote', '7'), caseId: 'case', amount: money(QUOTE), includes: [], validUntil: '2027-01-15T23:59:59.999Z', revision: 1 },
  tripComponents: [{ id: id('trip', '8'), caseId: 'case', name: 'Hotel', amount: money(TRIP), locked: false, enabled: true, refundableUntil: null, revision: 1 }],
  watches: [{ id: id('watch', '9'), subject: { modelNumber: 'W100', market: 'IN', condition: 'new' }, target: money(PRICE), state: 'active', everyHours: 24, limits: { callsPerDay: 1, totalSpendUsd: 1, endDate: '2027-02-01' } }],
} as never);

const prefill = { amount: { value: String(QUOTE), currency: null }, date: '2027-01-15', offer: null, budget: { value: String(BUDGET), currency: null }, item: 'Washer' };

describe('private display masks every amount in the chat figure cards', () => {
  it('budget, quote, commitments, offer and watch cards show no stored or prefilled figure', () => {
    const props = { transport: routeTransport({}), data: stored, reload: () => undefined };
    render(
      <Private>
        <EnvelopeForm {...props} prefill={prefill} />
        <QuoteForm {...props} prefill={prefill} />
        <TripForm {...props} prefill={prefill} />
        <OfferForm {...props} prefill={{ ...prefill, offer: { value: String(PRICE), currency: null } }} />
        <WatchForm {...props} />
      </Private>,
    );
    expect(screen.getAllByText('Hidden').length).toBeGreaterThan(0);
    expectNoSeededAmount();
  });

  it('a prefilled figure the owner cannot see still saves, and typing still works', async () => {
    const calls: Call[] = [];
    const transport = routeTransport({}, calls);
    render(
      <Private>
        <QuoteForm transport={transport} data={casePayload()} reload={() => undefined} prefill={prefill} />
      </Private>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save quote' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true));
    const sent = calls.find((c) => c.method === 'PUT')?.body;
    expect(typeof sent === 'string' ? JSON.parse(sent) : sent).toMatchObject({ amount: money(QUOTE) });

    const field = screen.getByLabelText(/^Quote/) as HTMLInputElement;
    fireEvent.change(field, { target: { value: '7000' } });
    expect(field.value).toBe('7000');
    expect(field.getAttribute('value')).toBeNull();
  });

  it('every amount field of the offer card is masked, and the saved line hides item and price', async () => {
    const calls: Call[] = [];
    render(
      <Private>
        <OfferForm transport={routeTransport({}, calls)} data={casePayload()} reload={() => undefined} prefill={{ ...prefill, offer: { value: String(PRICE), currency: null } }} />
      </Private>,
    );
    for (const [label, value] of [[/^Delivery/, String(TRIP)], [/^Installation/, String(QUOTE)], [/^Discount/, String(BUDGET)]] as const) {
      const field = screen.getByLabelText(label) as HTMLInputElement;
      expect(field.hasAttribute('data-private'), `${String(label)} is masked`).toBe(true);
      fireEvent.change(field, { target: { value } });
    }
    expect(screen.getByLabelText(/^Price/).hasAttribute('data-private')).toBe(true);
    expectNoSeededAmount();
    fireEvent.click(screen.getByRole('button', { name: 'Save offer' }));
    await screen.findByRole('status');
    const sent = calls.find((c) => c.method === 'POST')?.body;
    expect(typeof sent === 'string' ? JSON.parse(sent) : sent).toMatchObject({ price: money(PRICE), delivery: money(TRIP), installation: money(QUOTE), discount: money(BUDGET) });
    expect(screen.getByRole('status').textContent).not.toContain('Washer');
    expectNoSeededAmount();
  });

  it('a masked field refuses copy and cut', () => {
    render(
      <Private>
        <QuoteForm transport={routeTransport({})} data={stored} reload={() => undefined} prefill={prefill} />
      </Private>,
    );
    const field = screen.getByLabelText(/^Quote/);
    expect(fireEvent.copy(field)).toBe(false);
    expect(fireEvent.cut(field)).toBe(false);
  });

  it('with private display off the same cards show the figures', () => {
    render(<QuoteForm transport={routeTransport({})} data={stored} reload={() => undefined} prefill={prefill} />);
    expect(document.body.textContent).toContain('6,537.00');
    expect((screen.getByLabelText(/^Quote/) as HTMLInputElement).value).toBe(String(QUOTE));
  });
});

function engineInput(): EngineInput {
  return {
    currency: INR,
    envelope: money(BUDGET),
    tightMargin: money(5000),
    trip: [],
    repairQuote: { amount: money(QUOTE), validUntil: '2027-01-15' },
    replacement: {
      price: { value: money(PRICE), label: 'observed', at: '2026-12-19T08:00:00Z' },
      delivery: { value: money(0), label: 'observed', at: '2026-12-19T08:00:00Z' },
      installation: { value: money(0), label: 'observed', at: '2026-12-19T08:00:00Z' },
      discount: { value: money(0), label: 'observed', at: '2026-12-19T08:00:00Z' },
    },
    now: '2026-12-19',
  } as EngineInput;
}

describe('private display masks Plan impact', () => {
  it('the remaining figures, the price field and the slider carry no figure', () => {
    render(
      <Private>
        <PlanImpact input={engineInput()} />
      </Private>,
    );
    expectNoSeededAmount();
    // The leftover amounts (BUDGET - QUOTE and BUDGET - PRICE) are hidden too.
    expect(document.body.outerHTML).not.toContain((BUDGET - QUOTE).toLocaleString('en-US'));
    expect(document.body.outerHTML).not.toContain((BUDGET - PRICE).toLocaleString('en-US'));
  });

  it('the slider and the price field still recalculate while masked', () => {
    render(
      <Private>
        <PlanImpact input={engineInput()} />
      </Private>,
    );
    fireEvent.change(screen.getByRole('slider', { name: 'Replacement price' }), { target: { value: '100' } });
    expect(screen.getByText('What-if price')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.queryByText('What-if price')).toBeNull();
    fireEvent.change(screen.getByLabelText('Replacement price (INR)'), { target: { value: '40000' } });
    expect(screen.getByText('What-if price')).toBeTruthy();
    expectNoSeededAmount();
  });
});

describe('private display masks the other amount screens', () => {
  it('Compare shows no price or store', () => {
    render(
      <Private>
        <Compare offers={[{ id: 'offer_a', store: 'Quiet Store', condition: 'new', model: 'w100', amountMinor: PRICE * 100, currency: INR, observedAt: '2026-12-19T06:00:00Z', incomplete: false, excluded: false, possibleVariantMatch: false }]} program={null} />
      </Private>,
    );
    expectNoSeededAmount();
    expect(document.body.textContent).not.toContain('Quiet Store');
  });

  it('Watchlist shows no target, price or spend', () => {
    render(
      <Private>
        <Watchlist
          watches={[{ id: 'w1', subject: 'washer w100', state: 'active', target: money(PRICE), latestObservation: money(PRICE - 1000), trackingSince: '2026-12-19', observations: [{ amount: money(QUOTE), observedAt: '2026-12-19T07:00:00Z' }], spentTotal: money(TRIP) }]}
          replaceRemaining={money(-BUDGET)}
        />
      </Private>,
    );
    expectNoSeededAmount();
    expect(document.body.outerHTML).not.toContain((PRICE - 1000).toLocaleString('en-US'));
  });

  it('workspace money and minor-unit figures are masked', () => {
    render(
      <Private>
        <MoneyText value={money(BUDGET)} />
        <MinorUnits value={QUOTE * 100} suffix="open" />
      </Private>,
    );
    expectNoSeededAmount();
  });
});
