// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Transport } from '../transport.js';
import { apiGet, describeFailure, hasList, withRevision } from '../api.js';
import { isInPageAnchor, parseRoute, routeHref } from '../router.js';
import { caseScenarios, toMinor, type CasePayload } from '../views/case/case-data.js';
import { CasePage } from '../views/case/case-page.js';
import { decideOptions } from '../views/case/decide-tab.js';
import { opinionsFor } from '../views/case/judgement-tabs.js';
import { outcomeKind } from '../views/case/outcome-tab.js';
import { stepsFromCalls } from '../views/case/receipt-tab.js';
import { readingFrom } from '../views/case/capture-tab.js';
import { toCompareOffer } from '../views/case/compare-tab.js';
import { RecoveryShell } from '../features/recovery/recovery-shell.js';
import { preferencesFrom } from '../views/preferences-form.js';

afterEach(cleanup);

const CASE_ID = `case_${'1'.repeat(26)}`;
const VAULT = `vault_${'2'.repeat(26)}`;
const STAMP = '2026-12-19T09:00:00Z';
const INR = (amountMinor: number) => ({ amountMinor, currency: 'INR' });

function payload(overrides: Partial<CasePayload> = {}): CasePayload {
  return {
    case: { id: CASE_ID, workspaceId: `ws_${'3'.repeat(26)}`, template: 'repair_or_replace', state: 'open', objective: 'Washer drum noise', currency: 'INR', lockedItemIds: [], missing: [], vaultId: VAULT, revision: 1, createdAt: STAMP, updatedAt: STAMP } as CasePayload['case'],
    workspaceName: 'Home assets and repair',
    offers: [],
    envelope: null,
    quote: null,
    tripComponents: [],
    decision: null,
    watches: [],
    documents: [],
    ...overrides,
  };
}

function transportFor(routes: Record<string, unknown>, writes: { method: string; path: string; body: unknown }[] = []): Transport {
  const env = (data: unknown) => ({ success: true, data, error: null, meta: {} });
  return {
    get: async (path) => (path in routes ? { ok: true, value: env(routes[path]) } : { ok: false, error: 'NOT_FOUND: no route' }),
    post: async (path, body) => (writes.push({ method: 'POST', path, body }), { ok: true, value: env({}) }),
    patch: async (path, body) => (writes.push({ method: 'PATCH', path, body }), { ok: true, value: env({}) }),
    put: async (path, body) => (writes.push({ method: 'PUT', path, body: JSON.parse(body) }), { ok: true, value: env({}) }),
  };
}

describe('routes', () => {
  it('give every case tab its own address and parse back', () => {
    const href = routeHref({ name: 'case', id: CASE_ID, tab: 'compare' });
    expect(href).toBe(`#/cases/${CASE_ID}/compare`);
    expect(parseRoute(href)).toEqual({ name: 'case', id: CASE_ID, tab: 'compare' });
    expect(parseRoute('#/decisions/memory')).toEqual({ name: 'decisions', tab: 'memory' });
    expect(parseRoute('#/nowhere')).toEqual({ name: 'today' });
    expect(isInPageAnchor('#workspace-content')).toBe(true);
    expect(isInPageAnchor('#/cases')).toBe(false);
    expect(isInPageAnchor('')).toBe(false);
    expect(parseRoute(`#/cases/not-an-id`)).toEqual({ name: 'cases' });
  });
});

describe('api helpers', () => {
  it('keep the refusal code and reject malformed data', async () => {
    const t = transportFor({ '/v1/plans': { days: 'nope' } });
    const bad = await apiGet(t, '/v1/plans', hasList('days'));
    expect(bad.ok).toBe(false);
    const missing = await apiGet(t, '/v1/else');
    expect(missing.ok ? '' : missing.code).toBe('NOT_FOUND');
    expect(describeFailure({ code: 'NOT_SET_UP', message: 'x' })).toContain('not set up');
    expect(withRevision('/v1/a?b=1', 3)).toBe('/v1/a?b=1&expectedRevision=3');
  });

  it('parse money typed in major units to integer minor units', () => {
    expect(toMinor('1,234.5')).toBe(123450);
    expect(toMinor('12000')).toBe(1200000);
    expect(toMinor('12.345')).toBeNull();
    expect(toMinor('abc')).toBeNull();
  });
});

describe('case computations in the page', () => {
  it('offer the options the stored figures support', () => {
    const empty = decideOptions(payload());
    expect(empty.find((o) => o.id === 'wait')?.valid).toBe(true);
    const withQuote = payload({ envelope: { caseId: CASE_ID, amount: INR(5_000_000), tightMargin: INR(0), vaultId: VAULT, revision: 1, createdAt: STAMP, updatedAt: STAMP } as CasePayload['envelope'], quote: { id: `quote_${'4'.repeat(26)}`, caseId: CASE_ID, amount: INR(1_200_000), includes: [], validUntil: '2027-01-30T23:59:59Z', evidenceId: null, vaultId: VAULT, revision: 1, createdAt: STAMP, updatedAt: STAMP } as CasePayload['quote'] });
    expect(decideOptions(withQuote).find((o) => o.id === 'repair')?.valid).toBe(true);
    const opinions = opinionsFor(withQuote, STAMP);
    expect(opinions.mirror.status).toBe('no_history');
    expect(opinions.challenger.reasons?.[0]).toContain('replacement_price');
  });

  it('the Challenger with nothing missing and nothing conflicting says so, not "not enough evidence" (QA)', async () => {
    const complete = payload({
      envelope: { caseId: CASE_ID, amount: INR(5_000_000), tightMargin: INR(0), vaultId: VAULT, revision: 1, createdAt: STAMP, updatedAt: STAMP } as CasePayload['envelope'],
      quote: { id: `quote_${'4'.repeat(26)}`, caseId: CASE_ID, amount: INR(1_200_000), includes: [], validUntil: '2027-06-30T23:59:59Z', evidenceId: null, vaultId: VAULT, revision: 1, createdAt: STAMP, updatedAt: STAMP } as CasePayload['quote'],
      offers: [{ id: `offer_${'5'.repeat(26)}`, caseId: CASE_ID, seller: 'Store', condition: 'new', match: 'exact', url: null, price: { value: INR(3_200_000), label: 'owner_entered' }, delivery: { value: INR(0), label: 'owner_entered' }, installation: { value: null, label: 'missing' }, discount: { value: null, label: 'missing' }, excluded: false, revision: 1 }] as unknown as CasePayload['offers'],
    });
    const { challenger } = opinionsFor(complete, STAMP);
    expect(challenger.reasons?.[0]).toBe('nothing is missing and nothing conflicts');
    expect(challenger.status).toBe('clear');
    const { opinionTag } = await import('../features/first-case/opinions.js');
    expect(opinionTag(challenger)).toBe('Nothing to challenge');
    expect(opinionTag({ reasons: ['replace is incomplete'] })).toBe('Not enough evidence');
  });

  it('the Mirror shows what the owner\'s past decisions computed, and abstains only when there are too few (QA 0.1.0)', () => {
    const mirror = (over: Record<string, unknown>) => ({ caseId: CASE_ID, kind: 'mirror', stance: 'repair', reasons: ['3 comparable confirmed decisions'], evidenceIds: [], abstained: false, comparableCount: 3, vaultId: VAULT, ...over });
    const used = opinionsFor(payload({ opinions: [mirror({})] } as Partial<CasePayload>), STAMP);
    expect(used.mirror).toEqual({ stance: 'repair', reasons: ['3 comparable confirmed decisions'] });
    const few = opinionsFor(payload({ opinions: [mirror({ stance: 'abstain', abstained: true, comparableCount: 1, reasons: ['1 of 3 comparable confirmed decisions'] })] } as Partial<CasePayload>), STAMP);
    expect(few.mirror).toEqual({ status: 'no_history', reasons: ['1 of 3 comparable confirmed decisions'] });
  });

  it('a case with no budget shows remaining amounts as unknown, never as a shortfall', () => {
    const quote = { id: `quote_${'4'.repeat(26)}`, caseId: CASE_ID, amount: INR(650_000), includes: [], validUntil: '2027-01-02T23:59:59Z', evidenceId: null, vaultId: VAULT, revision: 1, createdAt: STAMP, updatedAt: STAMP } as CasePayload['quote'];
    const repairNoBudget = caseScenarios(payload({ quote })).find((s) => s.optionId === 'repair');
    expect(repairNoBudget).toMatchObject({ state: 'incomplete', remaining: null });
    const envelope = { caseId: CASE_ID, amount: INR(5_000_000), tightMargin: INR(0), vaultId: VAULT, revision: 1, createdAt: STAMP, updatedAt: STAMP } as CasePayload['envelope'];
    const repairWithBudget = caseScenarios(payload({ quote, envelope })).find((s) => s.optionId === 'repair');
    expect(repairWithBudget?.remaining).toEqual(INR(4_350_000));
    // Choosing stays possible: a missing budget does not withdraw an option in Decide.
    expect(decideOptions(payload({ quote })).find((o) => o.id === 'repair')?.valid).toBe(true);
  });

  it('map stored records to the screen shapes', () => {
    expect(outcomeKind('Verified: it works')).toBe('Verified');
    expect(outcomeKind('something else')).toBeNull();
    const steps = stepsFromCalls([{ id: 'c1', destination: 'monid', provider: 'monid', endpoint: '/v1/lookup', fieldsSent: [], notSent: [], at: STAMP, latencyMs: 5, billedCostUsd: 0.02, status: 'error' }]);
    expect(steps[0]).toMatchObject({ status: 'blocked', blockedReason: 'error', cost: { amountMinor: 2, currency: 'USD' } });
    const reading = readingFrom({ id: 'doc_1', mime: 'image/png', createdAt: STAMP, reading: { fields: { modelNumber: { text: 'WM-8', confidence: 0.9, perChar: [1, 0.3, 1, 1] }, amountPaid: { text: 'Rs 32,000.00', confidence: 1, perChar: [] } } } }, 'INR');
    expect(reading?.fields.model).toBe('WM-8');
    expect(reading?.fields.amountPaid).toEqual(INR(3_200_000));
    expect(reading?.lowConfidence).toEqual([{ field: 'model', charIndex: 1 }]);
    const offer = toCompareOffer({ id: 'offer_1', caseId: CASE_ID, title: 'Washer', price: { value: INR(100), label: 'owner_entered' }, delivery: { value: null, label: 'missing' }, installation: { value: INR(0), label: 'owner_entered' }, discount: { value: null, label: 'missing' }, seller: 'Store A', condition: 'new', rating: null, reviewCount: null, url: 'https://example.com/x', match: 'exact', excluded: false, sourceEndpoint: 'owner_entered', fetchedAt: STAMP } as never);
    expect(offer.incomplete).toBe(true);
  });
});

describe('case page', () => {
  it('saves the budget through PUT and reloads the stored case', async () => {
    const writes: { method: string; path: string; body: unknown }[] = [];
    render(<CasePage transport={transportFor({ [`/v1/cases/${CASE_ID}`]: payload() }, writes)} id={CASE_ID} tab="capture" />);
    expect(await screen.findByText('Washer drum noise')).toBeTruthy();
    expect(screen.getByText(/Home assets and repair/)).toBeTruthy();
    // The tab's form arrives with its chunk (case tabs load lazily), so wait for it.
    fireEvent.change(await screen.findByLabelText(/Money available/), { target: { value: '50000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save budget' }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toEqual({ method: 'PUT', path: `/v1/cases/${CASE_ID}/envelope`, body: { amount: INR(5_000_000), tightMargin: INR(0) } });
  });

  it('names the reason when the case cannot load', async () => {
    render(<CasePage transport={transportFor({})} id={CASE_ID} tab="capture" />);
    expect((await screen.findByRole('alert')).textContent).toContain('NOT_FOUND');
  });

  it('asks for a decision before an outcome', async () => {
    render(<CasePage transport={transportFor({ [`/v1/cases/${CASE_ID}`]: payload() })} id={CASE_ID} tab="outcome" />);
    expect(await screen.findByText(/No decision yet/)).toBeTruthy();
  });
});

describe('preferences', () => {
  const form = (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    return f;
  };
  it('sends only the filled fields, normalised, and refuses bad codes', () => {
    expect(preferencesFrom(form({ market: 'in', currency: '', maxCost: '0.05' }))).toEqual({ ok: true, body: { APP_MARKET: 'IN', MONID_MAX_COST: 0.05 } });
    expect(preferencesFrom(form({ market: 'IND' })).ok).toBe(false);
    expect(preferencesFrom(form({ currency: 'RS' })).ok).toBe(false);
    expect(preferencesFrom(form({ maxCost: '-1' })).ok).toBe(false);
  });
});

describe('recovery shell', () => {
  it('shows one panic lock when a screen nests its own shell inside the app one', () => {
    const t = transportFor({});
    render(
      <RecoveryShell transport={t}>
        <RecoveryShell transport={t}>
          <p>screen</p>
        </RecoveryShell>
      </RecoveryShell>,
    );
    expect(screen.getAllByRole('button', { name: 'Panic lock' })).toHaveLength(1);
    expect(screen.getByText('screen')).toBeTruthy();
  });
});