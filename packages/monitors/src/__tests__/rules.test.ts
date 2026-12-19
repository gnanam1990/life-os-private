import { describe, expect, it } from 'vitest';
import {
  MONITOR_DEFAULTS,
  RULES,
  fileFreshness,
  invalidatesApproval,
  plannedSpendEstimate,
  portfolioAlert,
  ruleFor,
  type MonitorKind,
  type MonitorState,
} from '../rules/rules.js';

const NOW = '2026-12-19T00:00:00.000Z';

function state(kind: MonitorKind, data: Record<string, unknown>): MonitorState {
  return { monitor: kind, nowIso: NOW, data };
}

// One row per monitor: the data that triggers, and the data that stops.
const TABLE: readonly {
  kind: MonitorKind;
  triggerData: Record<string, unknown>;
  expectedTrigger: string;
  quietData: Record<string, unknown>;
  stopData: Record<string, unknown>;
  expectedStop: string;
}[] = [
  { kind: 'charge_mismatch', triggerData: { repeatedPostedDebit: true }, expectedTrigger: 'repeated_debit', quietData: {}, stopData: { closedAgainstStatement: true }, expectedStop: 'closed_against_statement_evidence' },
  { kind: 'refund', triggerData: { promisedDate: '2026-12-18', creditedMinor: 0, dueMinor: 500000 }, expectedTrigger: 'promised_date_passed', quietData: { promisedDate: '2027-01-01', creditedMinor: 0, dueMinor: 500000 }, stopData: { creditedMinor: 500000, dueMinor: 500000 }, expectedStop: 'full_credit' },
  { kind: 'renewal', triggerData: { trialEnds: '2026-12-19' }, expectedTrigger: 'trial_ending', quietData: {}, stopData: { providerConfirmationAttached: true }, expectedStop: 'provider_confirmation_attached' },
  { kind: 'receivables', triggerData: { dueDate: '2026-12-18', openMinor: 100 }, expectedTrigger: 'invoice_due', quietData: { dueDate: '2027-01-01', openMinor: 100 }, stopData: { settlementMatched: true }, expectedStop: 'settlement_matched' },
  { kind: 'household', triggerData: { lowStock: true }, expectedTrigger: 'low_stock', quietData: {}, stopData: { memberAnswered: true }, expectedStop: 'member_answered_or_fee_paid' },
  { kind: 'trip', triggerData: { quoteValidUntil: '2026-12-18' }, expectedTrigger: 'quote_expired', quietData: { quoteValidUntil: '2027-06-01' }, stopData: { bookingsVerified: true }, expectedStop: 'bookings_verified' },
  { kind: 'asset', triggerData: { repeatedFault: true }, expectedTrigger: 'repeated_fault', quietData: {}, stopData: { serviceInvoiceAttached: true }, expectedStop: 'service_invoice_attached' },
  { kind: 'factory', triggerData: { stockOnHand: 3, reorderPoint: 10 }, expectedTrigger: 'reorder_point', quietData: { stockOnHand: 50, reorderPoint: 10 }, stopData: { signOffRecorded: true }, expectedStop: 'sign_off_recorded' },
  { kind: 'office', triggerData: { meetingsClash: true }, expectedTrigger: 'meetings_clash', quietData: {}, stopData: { responseFiled: true }, expectedStop: 'response_filed' },
  { kind: 'portfolio', triggerData: { priceMinor: 9000, thresholdMinor: 10000 }, expectedTrigger: 'threshold_crossed', quietData: { priceMinor: 11000, thresholdMinor: 10000 }, stopData: { reviewRecorded: true }, expectedStop: 'review_recorded' },
  { kind: 'other_roles', triggerData: { date: '2026-12-19' }, expectedTrigger: 'date_reminder', quietData: { date: '2027-01-01' }, stopData: { resolved: true }, expectedStop: 'resolved_by_owner' },
];

describe('monitor catalog', () => {
  it('has eleven rules beyond the price watch', () => {
    expect(RULES).toHaveLength(11);
  });

  it.each(TABLE)('$kind: trigger fires and stops correctly', (row) => {
    const rule = ruleFor(row.kind);
    const fired = rule.trigger(state(row.kind, row.triggerData));
    expect(fired?.kind).toBe(row.expectedTrigger);
    expect(rule.trigger(state(row.kind, row.quietData))).toBeNull();
    expect(rule.stop(state(row.kind, row.stopData))).toBe(row.expectedStop);
    expect(rule.stop(state(row.kind, {}))).toBeNull();
  });

  it('W26: an old import shows its date and asks for a new file, never all-clear', () => {
    const fresh = fileFreshness('2026-12-15T00:00:00.000Z', 7, NOW);
    expect(fresh.stale).toBe(false);
    expect(fresh.needsImport).toBe(false);
    const stale = fileFreshness('2026-11-01T00:00:00.000Z', 7, NOW);
    expect(stale.stale).toBe(true);
    expect(stale.needsImport).toBe(true);
    expect(stale.lastImportAt).toBe('2026-11-01T00:00:00.000Z');
    const never = fileFreshness(null, 7, NOW);
    expect(never.needsImport).toBe(true);
  });

  it('W21: a portfolio alert carries source time and thesis, no order action', () => {
    const alert = portfolioAlert('2026-12-18T15:00:00.000Z', 'thesis text');
    expect(alert.sourceTime).toBe('2026-12-18T15:00:00.000Z');
    expect(alert.thesis).toBe('thesis text');
    expect(alert.actions).not.toContain('buy');
    expect(alert.actions).not.toContain('sell');
    expect(alert.actions).toEqual(['review']);
  });

  it('ten items with two searches every six hours gives 80 searches a day', () => {
    const estimate = plannedSpendEstimate(10, 2, 4, 0.0021);
    expect(estimate.searchesPerDay).toBe(80);
    expect(estimate.costPerDayUsd).toBeCloseTo(0.168);
  });

  it('defaults keep outside calls off and amounts off the lock screen', () => {
    expect(MONITOR_DEFAULTS.outsideCallsEnabled).toBe(false);
    expect(MONITOR_DEFAULTS.localAlertsEnabled).toBe(true);
    expect(MONITOR_DEFAULTS.amountsOnLockScreen).toBe(false);
  });

  it('offline, lost authorisation, changed price and expired quotes invalidate approvals', () => {
    expect(invalidatesApproval('offline')).toBe(true);
    expect(invalidatesApproval('auth_lost')).toBe(true);
    expect(invalidatesApproval('price_changed')).toBe(true);
    expect(invalidatesApproval('quote_expired')).toBe(true);
  });
});
