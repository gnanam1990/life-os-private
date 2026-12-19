import { describe, expect, it } from 'vitest';
import { documentClosure, expiryApproaching, modelRouteForDocument } from '../workspaces/personal/service.js';
import { meetingsClash, officeClosure, reimbursementDue, shareableCalendar } from '../workspaces/office/service.js';
import { cashPosition, overdueInvoices, runwayReport, startupClosure } from '../workspaces/startup/service.js';
import { actuationAvailable, downtimeEstimate, industryClosure, partFit, signOffComplete } from '../workspaces/industry/service.js';
import { holdingExposure, holdingResult, thresholdAlert, tradingClosure } from '../workspaces/trading/service.js';
import { automatedLegalNoticeAvailable, propertyClosure, rentOpen } from '../workspaces/property/service.js';
import { insuranceExpiring, serviceDue, vehicleRunningCost, vehiclesClosure } from '../workspaces/vehicles/service.js';
import { healthClosure, healthEligibleForLearning, screenGenerationForHealth } from '../workspaces/health/service.js';
import { educationClosure, feeDue, fundingGap } from '../workspaces/education/service.js';
import { budgetRemaining, eventsClosure, quoteExpired } from '../workspaces/events/service.js';
import { captureProposal, developerClosure, recordVerdict, repoWriteAvailable } from '../workspaces/developer/service.js';

const NOW = '2026-12-19T00:00:00.000Z';

function usd(minor: number) {
  return { amountMinor: minor, currency: 'USD' };
}

describe('personal', () => {
  it('identity documents use model route none; renewal closes on the new document', () => {
    expect(modelRouteForDocument(true)).toBe('none');
    expect(modelRouteForDocument(false)).toBe('states_only');
    expect(documentClosure(true, false)).toBe('closed');
    expect(documentClosure(false, true)).toBe('closed');
    expect(documentClosure(false, false)).toBe('open');
    expect(expiryApproaching('2026-12-25', NOW, 30)).toBe(true);
    expect(expiryApproaching('2027-06-01', NOW, 30)).toBe(false);
  });
});

describe('office', () => {
  it('W20: what crosses to family is busy intervals only', () => {
    const blocks = [{ start: '2026-12-20T10:00:00.000Z', end: '2026-12-20T11:00:00.000Z' }];
    const shared = shareableCalendar(blocks);
    expect(shared).toEqual(blocks);
    expect(JSON.stringify(shared)).not.toContain('title');
    expect(JSON.stringify(shared)).not.toContain('attendee');
  });

  it('meeting clashes and the reimbursement tracker', () => {
    expect(meetingsClash({ start: 'a', end: 'c' }, { start: 'b', end: 'd' })).toBe(true);
    expect(meetingsClash({ start: 'a', end: 'b' }, { start: 'c', end: 'd' })).toBe(false);
    const claim = { id: 'r1', claimDate: '2026-11-01', amountMinor: 50000, matchedPaymentRowId: null };
    expect(reimbursementDue(claim, NOW, 30)).toBe(true);
    expect(reimbursementDue({ ...claim, matchedPaymentRowId: 'row9' }, NOW, 30)).toBe(false);
    expect(officeClosure(true, false)).toBe('closed');
    expect(officeClosure(false, true)).toBe('closed');
    expect(officeClosure(false, false)).toBe('open');
  });
});

describe('startup', () => {
  it('outstanding invoices are never counted as cash', () => {
    const invoices = [{ id: 'i1', amount: usd(900000), dueDate: '2026-12-01', paidMinor: 0 }];
    expect(cashPosition(usd(100000), invoices).amountMinor).toBe(100000);
    expect(overdueInvoices(invoices, NOW)).toHaveLength(1);
    expect(startupClosure(true)).toBe('closed');
  });

  it('runway shows the period and its rows', () => {
    const report = runwayReport(usd(600000), '2026-10-01', '2026-12-31', [
      { month: '2026-10', netOutflowMinor: 200000 },
      { month: '2026-11', netOutflowMinor: 200000 },
    ]);
    expect(report.months).toBe(3);
    expect(report.rows).toHaveLength(2);
    expect(runwayReport(usd(1), 'a', 'b', []).months).toBeNull();
  });
});

describe('industry', () => {
  it('downtime low/base/high, fit check, sign-off; no actuation path exists', () => {
    const cost = downtimeEstimate(usd(100000), { low: 1, base: 3, high: 7 });
    expect(cost.base.amountMinor).toBe(300000);
    expect(partFit([{ space: 100, item: null, margin: 5 }])).toBe('unknown_fit');
    expect(partFit([{ space: 100, item: 90, margin: 5 }])).toBe('fits');
    const partial = { reviewer: 'eng', mountingChecked: true, voltageChecked: true, capacityChecked: false, certificationChecked: true, at: NOW };
    expect(signOffComplete(partial)).toBe(false);
    expect(industryClosure(partial)).toBe('open');
    expect(industryClosure({ ...partial, capacityChecked: true })).toBe('closed');
    expect(actuationAvailable()).toBe(false);
  });
});

describe('trading', () => {
  const holding = { symbol: 'ACME', quantity: 2, costBasis: usd(10000), thesis: 't', threshold: usd(14000) };

  it('W17/W21: an alert lists the written conditions met, with source time — never buy or sell', () => {
    const alert = thresholdAlert(holding, usd(13900), '2026-12-18T15:00:00.000Z');
    expect(alert?.conditionsMet).toEqual(['price_at_or_below_threshold']);
    expect(alert?.sourceTime).toBe('2026-12-18T15:00:00.000Z');
    expect(alert?.actions).toEqual(['review']);
    expect(thresholdAlert(holding, usd(15000), NOW)).toBeNull();
    expect(thresholdAlert({ ...holding, threshold: null }, usd(1), NOW)).toBeNull();
    expect(thresholdAlert(holding, { amountMinor: 1, currency: 'EUR' }, NOW)).toBeNull();
  });

  it('exposure, result, closure', () => {
    expect(holdingExposure(usd(25000), usd(100000))).toBe(0.25);
    const result = holdingResult(usd(15000), usd(10000), 2, usd(500));
    expect(result.ok && result.value.amountMinor).toBe(9500);
    expect(tradingClosure(true)).toBe('closed');
  });
});

describe('property, vehicles, education, events', () => {
  it('rent ledger open amount and closure', () => {
    expect(rentOpen({ month: '2026-12', due: usd(100000), received: usd(60000), matchedStatementRowId: null })).toBe(40000);
    expect(propertyClosure(true, false)).toBe('closed');
    expect(automatedLegalNoticeAvailable()).toBe(false);
  });

  it('vehicles: running cost, service and insurance dates', () => {
    const cost = vehicleRunningCost(usd(100000), usd(50000), usd(50000), 20000);
    expect(cost.ok && cost.value.perUnit).toBe(10);
    expect(!vehicleRunningCost(usd(1), usd(1), usd(1), 0).ok).toBe(true);
    expect(serviceDue('2026-12-19', NOW)).toBe(true);
    expect(insuranceExpiring('2026-12-25', NOW, 30)).toBe(true);
    expect(vehiclesClosure(true)).toBe('closed');
  });

  it('education: funding gap and fee dates', () => {
    expect(fundingGap({ target: usd(200000), saved: usd(150000) }).amountMinor).toBe(50000);
    expect(feeDue('2026-12-19', NOW)).toBe(true);
    expect(educationClosure(true)).toBe('closed');
  });

  it('events: estimates and contracts are separate; locked commitments preserved', () => {
    expect(quoteExpired({ vendor: 'v', amount: usd(1), validUntil: '2026-12-18', isContract: false }, NOW)).toBe(true);
    expect(quoteExpired({ vendor: 'v', amount: usd(1), validUntil: null, isContract: false }, NOW)).toBe(false);
    const remaining = budgetRemaining(usd(500000), [usd(100000), usd(50000)]);
    expect(remaining.ok && remaining.value.amountMinor).toBe(350000);
    expect(!budgetRemaining(usd(1), [{ amountMinor: 1, currency: 'EUR' }]).ok).toBe(true);
    expect(eventsClosure(true)).toBe('closed');
  });
});

describe('health', () => {
  it('model route none is enforced and health episodes are never eligible for learning', () => {
    expect(screenGenerationForHealth()).toEqual({ ok: false, error: 'MODEL_ROUTE_NONE' });
    expect(healthEligibleForLearning()).toBe(false);
    expect(healthClosure(true)).toBe('closed');
  });
});

describe('developer', () => {
  it('a proposal is sealed before the verdict, labelled manual; repositories are read-only', () => {
    const capture = captureProposal('use sqlite', NOW);
    expect(capture.label).toBe('manual');
    expect(capture.verdict).toBeNull();
    expect(recordVerdict(capture, 'accept').verdict).toBe('accept');
    expect(developerClosure(true, true)).toBe('closed');
    expect(developerClosure(true, false)).toBe('open');
    expect(repoWriteAvailable()).toBe(false);
  });
});
