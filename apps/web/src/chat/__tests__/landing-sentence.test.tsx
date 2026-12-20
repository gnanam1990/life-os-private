// @vitest-environment jsdom
import '../../components/ui/__tests__/dom-setup.js';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '../../components/ui/tooltip.js';
import { PrivateDisplayContext } from '../../private-display.js';
import { CardView } from '../cards/card-view.js';
import { ThreadProvider } from '../thread-context.js';
import type { CardPart } from '../types.js';
import { ReplyTextContext } from '../reply-text.js';
import { opinionsFor } from '../../views/case/judgement-tabs.js';
import { defaultQuoteValidUntil } from '../../views/case/case-inputs.js';
import { CASE_ID, casePayload, envelope, id, partId, routeTransport, THREAD_ID, workspace, type Call } from './fixtures.js';
import type { CasePayload } from '../../views/case/case-data.js';

// QA pass of 0.1.0: the landing page's one sentence, typed into a fresh vault, must fill every
// figure it names, and each card's Save must either save or say what is missing.

const LANDING =
  'Our washing machine stopped draining. The repair shop quoted ₹6,500 to replace the drain pump. A new front-loader costs ₹32,000. My budget this month is ₹40,000.';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function card(cardType: string): CardPart {
  return { id: partId(), kind: 'card', template: 'form', cardType, ref: { kind: 'case', id: CASE_ID }, revisionAtPost: 1 } as CardPart;
}

function WithCase({ children, payload, calls = [], routes = {} }: { children: ReactNode; payload: CasePayload; calls?: Call[]; routes?: Record<string, unknown> }) {
  const transport = routeTransport({ [`/v1/cases/${CASE_ID}`]: envelope(payload), ...routes }, calls);
  return (
    <PrivateDisplayContext.Provider value={false}>
      <TooltipProvider>
        <ThreadProvider transport={transport} threadId={THREAD_ID} caseId={CASE_ID} workspaces={[workspace()]} openBoard={() => {}} openReceipt={() => {}}>
          <ReplyTextContext.Provider value={LANDING}>
            <main>{children}</main>
          </ReplyTextContext.Provider>
        </ThreadProvider>
      </TooltipProvider>
    </PrivateDisplayContext.Provider>
  );
}

describe('the landing sentence', () => {
  it('fills the quote, the new price and the budget, each from its own figure', async () => {
    render(
      <WithCase payload={casePayload({ envelope: null } as Partial<CasePayload>)}>
        <CardView part={card('quote_form')} />
        <CardView part={card('offer_form')} />
        <CardView part={card('envelope_form')} />
      </WithCase>,
    );
    const quote = await screen.findByRole('form', { name: 'Repair quote' }, { timeout: 5000 });
    expect((within(quote).getByLabelText(/^Quote/) as HTMLInputElement).value).toBe('6500');
    const offer = await screen.findByRole('form', { name: 'Enter an offer' }, { timeout: 5000 });
    expect((within(offer).getByLabelText(/^Price/) as HTMLInputElement).value).toBe('32000');
    const budget = await screen.findByRole('form', { name: 'Budget' });
    expect((within(budget).getByLabelText(/^Money available/) as HTMLInputElement).value).toBe('40000');
  });

  it('the sentence cannot give a valid-until date, so the quote starts 30 days out, marked estimated, and saves', async () => {
    const calls: Call[] = [];
    const user = userEvent.setup();
    render(
      <WithCase payload={casePayload({ quote: null } as unknown as Partial<CasePayload>)} calls={calls} routes={{ [`PUT /v1/cases/${CASE_ID}/quote`]: envelope({}) }}>
        <CardView part={card('quote_form')} />
      </WithCase>,
    );
    const quote = await screen.findByRole('form', { name: 'Repair quote' }, { timeout: 5000 });
    const expected = defaultQuoteValidUntil(new Date());
    const input = within(quote).getByLabelText('Valid until') as HTMLInputElement;
    expect(input.value).toBe(expected);
    expect(input.getAttribute('aria-describedby')).toBeTruthy();
    expect(within(quote).getByText(/Estimated: 30 days from today/)).toBeTruthy();
    await user.click(within(quote).getByRole('button', { name: 'Save quote' }));
    await waitFor(() => expect(JSON.parse(String(calls.find((c) => c.method === 'PUT')?.body))).toMatchObject({ amount: { amountMinor: 650000, currency: 'INR' }, validUntil: expected }));
  });

  it('defaultQuoteValidUntil is the local day 30 days after today', () => {
    expect(defaultQuoteValidUntil(new Date(2026, 11, 20, 23, 30))).toBe('2027-01-19');
    expect(defaultQuoteValidUntil(new Date(2027, 1, 1, 0, 5))).toBe('2027-03-03');
  });

  it('Save quote with the date cleared still says what is missing', async () => {
    const calls: Call[] = [];
    const user = userEvent.setup();
    render(
      <WithCase payload={casePayload({ quote: null } as unknown as Partial<CasePayload>)} calls={calls}>
        <CardView part={card('quote_form')} />
      </WithCase>,
    );
    const quote = await screen.findByRole('form', { name: 'Repair quote' }, { timeout: 5000 });
    await user.clear(within(quote).getByLabelText('Valid until'));
    await user.click(within(quote).getByRole('button', { name: 'Save quote' }));
    expect((await within(quote).findByRole('alert')).textContent).toMatch(/valid until/i);
    expect(calls.some((c) => c.method === 'PUT')).toBe(false);
  });

  it('the store is optional: an offer without one saves as "Not given"', async () => {
    const calls: Call[] = [];
    const user = userEvent.setup();
    render(
      <WithCase payload={casePayload()} calls={calls} routes={{ [`POST /v1/cases/${CASE_ID}/offers`]: envelope({}) }}>
        <CardView part={card('offer_form')} />
      </WithCase>,
    );
    const offer = await screen.findByRole('form', { name: 'Enter an offer' }, { timeout: 5000 });
    expect(within(offer).getByLabelText(/^Store \(optional\)/)).toBeTruthy();
    await user.clear(within(offer).getByLabelText(/^Item/));
    await user.type(within(offer).getByLabelText(/^Item/), 'Front-loader');
    await user.type(within(offer).getByLabelText(/^Delivery/), '0');
    await user.click(within(offer).getByRole('button', { name: 'Save offer' }));
    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ title: 'Front-loader', seller: 'Not given', price: { amountMinor: 3200000 }, delivery: { amountMinor: 0 } }));
  });

  it('an offer saved without a delivery figure says plainly that it is not ranked (T04)', async () => {
    const calls: Call[] = [];
    const user = userEvent.setup();
    render(
      <WithCase payload={casePayload()} calls={calls} routes={{ [`POST /v1/cases/${CASE_ID}/offers`]: envelope({}) }}>
        <CardView part={card('offer_form')} />
      </WithCase>,
    );
    const offer = await screen.findByRole('form', { name: 'Enter an offer' }, { timeout: 5000 });
    expect(within(offer).getByLabelText(/^Delivery .*needed to rank/)).toBeTruthy();
    await user.clear(within(offer).getByLabelText(/^Item/));
    await user.type(within(offer).getByLabelText(/^Item/), 'Front-loader');
    await user.click(within(offer).getByRole('button', { name: 'Save offer' }));
    const status = await within(offer).findByRole('status');
    expect(status.textContent).toMatch(/no delivery figure/i);
    expect(status.textContent).toMatch(/not ranked/i);
    const body = calls.find((c) => c.method === 'POST')?.body as Record<string, unknown>;
    expect(body['delivery']).toBeUndefined();
  });

  it('a stored quote shows the day the owner typed, in a time zone east of UTC', async () => {
    const real = Intl.DateTimeFormat.prototype.resolvedOptions;
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (this: Intl.DateTimeFormat) {
      return { ...real.call(this), timeZone: 'Asia/Kolkata' };
    });
    const quote = { id: id('quo', '1'), caseId: CASE_ID, amount: { amountMinor: 650000, currency: 'INR' }, includes: [], validUntil: '2027-01-15T23:59:59.000Z', revision: 1 };
    render(
      <WithCase payload={casePayload({ quote } as unknown as Partial<CasePayload>)}>
        <CardView part={card('quote_form')} />
      </WithCase>,
    );
    const form = await screen.findByRole('form', { name: 'Repair quote' }, { timeout: 5000 });
    await waitFor(() => expect(form.textContent).toMatch(/valid until 15 Jan 2027/));
  });
});

describe('the Challenger with an offer whose delivery fee is missing', () => {
  it('asks about the delivery fee first (test plan: Challenger, missing fee first)', () => {
    const payload = casePayload();
    const offer = payload.offers[0]!;
    const quote = { id: id('quo', '1'), caseId: CASE_ID, amount: { amountMinor: 650000, currency: 'INR' }, includes: [], validUntil: '2027-01-15T23:59:59.000Z', revision: 1 };
    const withoutDelivery = { ...payload, quote, offers: [{ ...offer, delivery: { value: null, label: 'missing' } }] } as unknown as CasePayload;
    const { challenger } = opinionsFor(withoutDelivery, '2026-12-20T10:00:00.000Z');
    expect(challenger.stance).toBe('question');
    expect((challenger.reasons ?? []).join(' ')).toMatch(/delivery/);
  });
});
