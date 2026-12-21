// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { EngineInput } from '@lifeos/core';
import { buildScenarios } from '@lifeos/core';
import { PlanImpact } from '../plan-impact.js';
import { Compare } from '../compare.js';
import { Capture } from '../capture.js';
import { Decide, optionLine } from '../decide.js';
import { Opinions } from '../opinions.js';
import { Watchlist } from '../watchlist.js';
import { timeOfDay } from '../../../chat/format.js';

afterEach(cleanup);

const INR = 'INR';
const money = (n: number) => ({ amountMinor: n, currency: INR });
const labeled = (n: number, label: 'observed' | 'missing' | 'stale' | 'estimated' | 'owner_entered' = 'observed') => ({
  value: label === 'missing' ? null : money(n),
  label,
  at: '2026-12-19T08:00:00Z',
});

function engineInput(overrides: Partial<EngineInput> = {}): EngineInput {
  return {
    currency: INR,
    envelope: money(100000),
    tightMargin: money(5000),
    trip: [
      { id: 'flight', amount: money(30000), locked: true, enabled: true, refundableUntil: null },
      { id: 'hotel', amount: money(20000), locked: false, enabled: true, refundableUntil: '2026-12-25' },
    ],
    repairQuote: { amount: money(8000), validUntil: '2026-12-30' },
    replacement: {
      price: labeled(60000),
      delivery: labeled(1500),
      installation: labeled(0),
      discount: labeled(0),
    },
    now: '2026-12-19',
    ...overrides,
  };
}

describe('Plan impact amounts say what they are (QA: bare 33,500 / 6,076 / 40,000)', () => {
  it('every remaining figure carries the words "Left of budget after this"', () => {
    render(<PlanImpact input={engineInput()} />);
    const rows = within(screen.getByRole('list', { name: 'Scenarios' })).getAllByRole('listitem');
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.textContent).toContain('Left of budget after this');
  });
});

describe('T03: slider and toggle recalculate with no model call; undo restores', () => {
  it('moving the slider recalculates the bars in the page', () => {
    const modelCalls: number[] = [];
    const input = engineInput();
    render(<PlanImpact input={input} onModelCall={() => modelCalls.push(1)} />);
    const before = screen.getByTestId('scenario-replace-remaining').textContent;
    const slider = screen.getByRole('slider', { name: 'Replacement price' });
    fireEvent.change(slider, { target: { value: '40000' } });
    const after = screen.getByTestId('scenario-replace-remaining').textContent;
    expect(before).not.toBe(after);
    expect(screen.getByText(/What-if price/)).toBeTruthy();
    expect(modelCalls.length).toBe(0);
  });

  it('the price field shows and takes whole units, grouped, while the engine gets minor units', () => {
    render(<PlanImpact input={engineInput({ replacement: { price: labeled(3200000), delivery: labeled(0), installation: labeled(0), discount: labeled(0) } })} />);
    const field = screen.getByRole('textbox', { name: 'Replacement price (INR)' }) as HTMLInputElement;
    expect(field.value).toBe('32,000');
    const slider = screen.getByRole('slider', { name: 'Replacement price' }) as HTMLInputElement;
    expect(slider.value).toBe('3200000');
    fireEvent.change(field, { target: { value: '45,000.50' } });
    expect(slider.value).toBe('4500050');
    fireEvent.blur(field);
    expect(field.value).toBe('45,000.50');
    fireEvent.change(slider, { target: { value: '4000000' } });
    expect(field.value).toBe('40,000');
  });

  it('undo restores exactly the saved plan', () => {
    const input = engineInput();
    render(<PlanImpact input={input} />);
    const saved = screen.getByTestId('scenario-replace-remaining').textContent;
    fireEvent.change(screen.getByRole('slider', { name: 'Replacement price' }), { target: { value: '40000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByTestId('scenario-replace-remaining').textContent).toBe(saved);
    expect(screen.queryByText(/What-if price/)).toBeNull();
  });

  it('the toggle is named after the case\'s own optional part and recalculates without a model call', () => {
    render(<PlanImpact input={engineInput()} componentNames={{ flight: 'flights', hotel: 'hotel upgrade' }} />);
    expect(screen.getByText(/without hotel upgrade/)).toBeTruthy();
    const before = screen.getByTestId('scenario-replace-remaining').textContent;
    fireEvent.click(screen.getByRole('switch', { name: 'Keep hotel upgrade' }));
    expect(screen.getByTestId('scenario-replace-remaining').textContent).not.toBe(before);
  });

  it('a repair case with no optional trip part shows no keep toggle and no upgrade wording', () => {
    render(<PlanImpact input={engineInput({ trip: [] })} />);
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByText(/upgrade/i)).toBeNull();
    expect(screen.getByText('Repair')).toBeTruthy();
    expect(screen.getByText('Replace')).toBeTruthy();
  });

  it('a buy-or-wait case shows its own options and a plain price control', () => {
    render(<PlanImpact input={engineInput({ trip: [] })} template="buy_or_wait" />);
    expect(screen.getByText('Buy now')).toBeTruthy();
    expect(screen.getByText('Watch the price')).toBeTruthy();
    expect(screen.queryByText('Repair')).toBeNull();
    expect(screen.getByRole('slider', { name: 'Price' })).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('no budget: every remaining amount reads Unknown with the missing label, never a shortfall', () => {
    render(<PlanImpact input={engineInput({ envelope: null, tightMargin: null })} />);
    expect(screen.getByTestId('scenario-replace-remaining').textContent).toBe('Unknown');
    expect(screen.queryByText(/Shortfall/i)).toBeNull();
    expect(screen.getByText(/No budget is set/)).toBeTruthy();
  });
});

describe('T04: delivery cost missing', () => {
  it('replacement is incomplete and never ranked cheapest', () => {
    const input = engineInput();
    input.replacement = { ...input.replacement!, delivery: { value: null, label: 'missing', observedAt: '2026-12-19T08:00:00Z' } };
    render(<PlanImpact input={input} />);
    expect(screen.getByTestId('scenario-replace-state').textContent).toContain('Incomplete');
    // QA 0.1.0: the row says which figure is missing and how to fill it, instead of a bare state.
    expect(screen.getByText(/delivery fee is missing/i)).toBeTruthy();
  });
});

describe('T05/T06: locked dates and expired refunds', () => {
  it('no suggestion removes or changes a locked trip component', () => {
    const scenarios = buildScenarios(engineInput());
    for (const s of scenarios) expect(s.removedComponentIds).not.toContain('flight');
  });

  it('a component whose refund expired yields a withdrawn scenario with its reason', () => {
    const input = engineInput();
    input.trip = [{ id: 'hotel', amount: money(20000), locked: false, enabled: true, refundableUntil: '2026-12-01' }];
    const scenarios = buildScenarios(input);
    const withdrawn = scenarios.find((s) => s.withdrawnReason === 'refund_expired');
    expect(withdrawn).toBeDefined();
    render(<PlanImpact input={input} />);
    expect(screen.getByText(/Withdrawn: the upgrade refund ended|withdrawn/i)).toBeTruthy();
  });
});

describe('T07: target met while replace is a shortfall', () => {
  it('the good price and the shortfall appear together and no purchase is offered', () => {
    render(
      <Watchlist
        watches={[
          {
            id: `watch_${'2'.repeat(26)}`,
            subject: 'washer w100',
            state: 'active',
            target: money(55000),
            latestObservation: money(54000),
            trackingSince: '2026-12-19',
            observations: [{ amount: money(54000), observedAt: '2026-12-19T07:00:00Z' }],
            spentTotal: money(60),
          },
        ]}
        replaceRemaining={money(-15000)}
      />,
    );
    expect(screen.getByText(/Target met/).textContent).toContain('short');
    expect(screen.queryByRole('button', { name: /buy|purchase/i })).toBeNull();
  });
});

describe('T08/T17: compare rules', () => {
  const offers = [
    { id: 'offer_a', store: 'store one', condition: 'new', model: 'w100', amountMinor: 60000, currency: INR, observedAt: '2026-12-19T06:00:00Z', incomplete: false, excluded: false, possibleVariantMatch: false },
    { id: 'offer_b', store: 'store two', condition: 'used', model: 'w100', amountMinor: 30000, currency: INR, observedAt: '2026-12-19T06:30:00Z', incomplete: false, excluded: false, possibleVariantMatch: false },
    { id: 'offer_c', store: 'store three', condition: 'new', model: 'w200', amountMinor: 20000, currency: INR, observedAt: '2026-12-19T07:00:00Z', incomplete: false, excluded: false, possibleVariantMatch: true },
  ];

  it('a different model or condition is labelled or excluded, never substituted (T08)', () => {
    render(<Compare offers={offers} program={null} />);
    expect(screen.getByText('Different variant')).toBeTruthy();
    const cheapest = screen.getByTestId('cheapest');
    expect(cheapest.textContent).not.toContain('store three');
  });

  it('an offer missing its delivered total is incomplete and not ranked cheapest (T04)', () => {
    render(<Compare offers={[{ ...offers[0]!, incomplete: true }]} program={null} />);
    expect(screen.getByText(/Not ranked/)).toBeTruthy();
  });

  it('two disagreeing sources are both shown with times, neither preferred (T17)', () => {
    render(
      <Compare
        offers={[offers[0]!, offers[1]!]}
        program={null}
        conflicts={[{ offerA: 'offer_a', offerB: 'offer_b' }]}
      />,
    );
    // The time seen is on this device's clock, not the stored UTC string.
    expect(screen.getByTestId('conflict-offer_a').textContent).toContain(timeOfDay('2026-12-19T06:00:00Z'));
    expect(screen.getByTestId('conflict-offer_b').textContent).toContain(timeOfDay(offers[1]!.observedAt));
  });

  it('a failed parse shows the standard view, never blank', () => {
    render(<Compare offers={offers} program={'x = Broken("zzz")\n'} parseFailed={true} />);
    expect(screen.getByText('Standard view')).toBeTruthy();
    expect(screen.getByText('Standard view').closest('section')?.textContent?.length).toBeGreaterThan(0);
  });
});

describe('T09: blurred digit in capture', () => {
  it('low-confidence characters are highlighted and downstream is blocked until confirmed', () => {
    render(
      <Capture
        reading={{
          fields: { brand: 'brandx', model: 'w1?0', amountPaid: money(64000) },
          lowConfidence: [{ field: 'model', charIndex: 2 }],
        }}
      />,
    );
    expect(screen.getByText('Check the highlighted characters.')).toBeTruthy();
    expect(screen.getByText('Confirm the model number to continue.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open the case' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm the model number' }));
    expect(screen.getByText('Model number confirmed.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open the case' })).toHaveProperty('disabled', false);
  });

  it('typed entry is always available', () => {
    render(<Capture reading={null} />);
    expect(screen.getByLabelText('Model number')).toBeTruthy();
  });
});

describe('T18: new owner with no history', () => {
  it('the Mirror abstains; Advisor and Challenger are shown', () => {
    render(
      <Opinions
        mirror={{ status: 'no_history' }}
        advisor={{ stance: 'repair', reasons: ['Envelope intact'] }}
        challenger={{ stance: 'wait', reasons: ['Price falling'] }}
      />,
    );
    expect(screen.getByText('I need more comparable decisions')).toBeTruthy();
    expect(screen.getByText('Repair')).toBeTruthy();
    expect(screen.getByText('Wait')).toBeTruthy();
  });
});

describe('Decide', () => {
  it('is fixed: its tree contains no generated Renderer', () => {
    render(
      <Decide
        options={[
          { id: 'repair', label: 'Repair', valid: true },
          { id: 'replace', label: 'Replace', valid: false, invalidReason: 'the delivery cost is missing' },
          { id: 'wait', label: 'Wait', valid: true },
        ]}
        onSave={() => {}}
      />,
    );
    expect(screen.getByText('Saving does not send or buy anything.')).toBeTruthy();
    expect(screen.getByText(/Replace: the delivery cost is missing/)).toBeTruthy();
    expect(screen.queryByTestId('openui-renderer')).toBeNull();
  });

  it('says an unavailable option name once, with its reason', () => {
    expect(optionLine({ id: 'repair', label: 'Repair', valid: false, invalidReason: 'its figures are incomplete' })).toBe('Repair: its figures are incomplete.');
    expect(optionLine({ id: 'repair', label: 'Repair', valid: false, invalidReason: 'the quote ended on 2 January.' })).toBe('Repair: the quote ended on 2 January.');
    expect(optionLine({ id: 'wait', label: 'Wait', valid: true })).toBe('Wait');
    render(<Decide options={[{ id: 'repair', label: 'Repair', valid: false, invalidReason: 'its figures are incomplete' }]} onSave={() => {}} />);
    const fieldset = screen.getByText('Option').closest('fieldset');
    expect(fieldset?.textContent).toBe('Option (required)Repair: its figures are incomplete.');
    expect(fieldset?.textContent?.match(/Repair/g)).toHaveLength(1);
  });

  it('saving without an option or date shows the exact error lines', () => {
    render(<Decide options={[{ id: 'repair', label: 'Repair', valid: true }]} onSave={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save decision' }));
    expect(screen.getByText('Choose an option.')).toBeTruthy();
    expect(screen.getByText('Pick a check-in date.')).toBeTruthy();
  });

  it('success reads "Decision saved. Nothing was sent or bought."', () => {
    render(<Decide options={[{ id: 'repair', label: 'Repair', valid: true }]} onSave={() => {}} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Repair' }));
    fireEvent.change(screen.getByLabelText('Check-in date'), { target: { value: '2026-12-26' } });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'The repair is cheaper.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save decision' }));
    expect(screen.getByText('Decision saved. Nothing was sent or bought.')).toBeTruthy();
  });

  // Test report: Wait with a check-in date and no reason went to the server, which refused the
  // empty reason, and the form was cleared. The reason is now checked on the page, each error
  // sits next to its field, and nothing the owner typed is lost.
  it('marks option, reason and check-in date as required, in text and for assistive tech', () => {
    render(<Decide options={[{ id: 'wait', label: 'Wait', valid: true }]} onSave={() => {}} />);
    expect(screen.getByLabelText('Reason').getAttribute('aria-required')).toBe('true');
    expect(screen.getByLabelText('Check-in date').getAttribute('aria-required')).toBe('true');
    expect(screen.getByRole('radiogroup', { name: /Option/ }).getAttribute('aria-required')).toBe('true');
    expect(screen.getAllByText('(required)')).toHaveLength(3);
  });

  it('an empty reason is refused on the page, next to the field, and keeps the choice and date', () => {
    const saved: unknown[] = [];
    render(<Decide options={[{ id: 'wait', label: 'Wait', valid: true }]} onSave={(c) => { saved.push(c); }} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Wait' }));
    fireEvent.change(screen.getByLabelText('Check-in date'), { target: { value: '2027-01-10' } });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save decision' }));
    expect(saved).toEqual([]);
    const reason = screen.getByLabelText('Reason');
    const alert = screen.getByText('Write a reason.');
    expect(alert.getAttribute('role')).toBe('alert');
    expect(reason.getAttribute('aria-invalid')).toBe('true');
    expect(reason.getAttribute('aria-describedby')).toBe(alert.id);
    expect((screen.getByRole('radio', { name: 'Wait' }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText('Check-in date') as HTMLInputElement).value).toBe('2027-01-10');
    expect(screen.queryByText('Decision saved. Nothing was sent or bought.')).toBeNull();
  });

  it('a refused save keeps every input and shows the server message inline', async () => {
    const { rerender } = render(<Decide options={[{ id: 'wait', label: 'Wait', valid: true }]} onSave={async () => false} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Wait' }));
    fireEvent.change(screen.getByLabelText('Check-in date'), { target: { value: '2027-01-10' } });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Prices drop in January.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save decision' }));
    rerender(<Decide options={[{ id: 'wait', label: 'Wait', valid: true }]} onSave={async () => false} serverError="The decision was not saved. reason is required" />);
    expect((await screen.findByText('The decision was not saved. reason is required')).getAttribute('role')).toBe('alert');
    expect(screen.queryByText('Decision saved. Nothing was sent or bought.')).toBeNull();
    expect((screen.getByRole('radio', { name: 'Wait' }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText('Check-in date') as HTMLInputElement).value).toBe('2027-01-10');
    expect((screen.getByLabelText('Reason') as HTMLTextAreaElement).value).toBe('Prices drop in January.');
  });
});

describe('Watchlist states', () => {
  it('first day reads "tracking since today" and only real observations are plotted', () => {
    render(
      <Watchlist
        watches={[
          {
            id: `watch_${'9'.repeat(26)}`,
            subject: 'washer w100',
            state: 'active',
            target: money(55000),
            latestObservation: null,
            trackingSince: '2026-12-19',
            observations: [],
            spentTotal: money(0),
          },
        ]}
        replaceRemaining={null}
        today="2026-12-19"
      />,
    );
    expect(screen.getByText('tracking since today')).toBeTruthy();
    expect(screen.queryByTestId('forecast')).toBeNull();
  });

  it('empty state reads exactly', () => {
    render(<Watchlist watches={[]} replaceRemaining={null} />);
    expect(screen.getByText('No watches yet. Set one from a case.')).toBeTruthy();
  });

  it('a target met by editing the threshold is labelled a manual change', () => {
    render(
      <Watchlist
        watches={[
          {
            id: `watch_${'8'.repeat(26)}`,
            subject: 'washer w100',
            state: 'active',
            target: money(55000),
            targetEditedByOwner: true,
            latestObservation: money(54000),
            trackingSince: '2026-12-15',
            observations: [{ amount: money(54000), observedAt: '2026-12-19T07:00:00Z' }],
            spentTotal: money(20),
          },
        ]}
        replaceRemaining={null}
      />,
    );
    expect(screen.getByText('Manual change')).toBeTruthy();
  });
});
