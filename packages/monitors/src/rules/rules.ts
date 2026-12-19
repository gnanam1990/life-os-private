// The eleven monitors beyond the price watch, as rules on the shared
// scheduler (plan §26). No rule holds a timer or a network call: each is a
// pure evaluation over state assembled by the host.

import type { Money } from '@lifeos/contracts';

export type MonitorKind =
  | 'charge_mismatch'
  | 'refund'
  | 'renewal'
  | 'receivables'
  | 'household'
  | 'trip'
  | 'asset'
  | 'factory'
  | 'office'
  | 'portfolio'
  | 'other_roles';

export interface MonitorEvent {
  monitor: MonitorKind;
  kind: string;
  detail: string;
}

export interface MonitorState {
  monitor: MonitorKind;
  nowIso: string;
  data: Readonly<Record<string, unknown>>;
}

export type StopCondition = string;

export interface MonitorRule {
  kind: MonitorKind;
  trigger: (state: MonitorState) => MonitorEvent | null;
  stop: (state: MonitorState) => StopCondition | null;
}

function datePassed(nowIso: string, date: string): boolean {
  return nowIso.slice(0, 10) >= date;
}

export const RULES: readonly MonitorRule[] = [
  {
    kind: 'charge_mismatch',
    trigger: (s) => {
      const repeated = s.data['repeatedPostedDebit'] === true;
      const pendingPast = typeof s.data['pendingExpectedDate'] === 'string' && datePassed(s.nowIso, s.data['pendingExpectedDate'] as string);
      if (repeated) return { monitor: 'charge_mismatch', kind: 'repeated_debit', detail: 'a possible repeated posted debit' };
      if (pendingPast) return { monitor: 'charge_mismatch', kind: 'pending_overdue', detail: 'a pending item past its expected date' };
      return null;
    },
    stop: (s) => (s.data['closedAgainstStatement'] === true ? 'closed_against_statement_evidence' : null),
  },
  {
    kind: 'refund',
    trigger: (s) => {
      const promised = s.data['promisedDate'];
      const credited = s.data['creditedMinor'] as number | undefined;
      const due = s.data['dueMinor'] as number | undefined;
      if (typeof promised === 'string' && datePassed(s.nowIso, promised) && (credited ?? 0) < (due ?? 0)) {
        return { monitor: 'refund', kind: 'promised_date_passed', detail: 'the promised date passed with no matching credit' };
      }
      return null;
    },
    stop: (s) => {
      if (s.data['denial'] === true) return 'denial';
      const credited = s.data['creditedMinor'] as number | undefined;
      const due = s.data['dueMinor'] as number | undefined;
      if (credited !== undefined && due !== undefined && credited >= due) return 'full_credit';
      return null;
    },
  },
  {
    kind: 'renewal',
    trigger: (s) => {
      if (s.data['noticeReceived'] === true) return { monitor: 'renewal', kind: 'notice', detail: 'a renewal notice' };
      if (typeof s.data['trialEnds'] === 'string' && datePassed(s.nowIso, s.data['trialEnds'] as string)) {
        return { monitor: 'renewal', kind: 'trial_ending', detail: 'a trial ending' };
      }
      if (s.data['priceChanged'] === true) return { monitor: 'renewal', kind: 'price_change', detail: 'a price change' };
      return null;
    },
    stop: (s) => (s.data['providerConfirmationAttached'] === true ? 'provider_confirmation_attached' : null),
  },
  {
    kind: 'receivables',
    trigger: (s) => {
      if (typeof s.data['dueDate'] === 'string' && datePassed(s.nowIso, s.data['dueDate'] as string) && (s.data['openMinor'] as number) > 0) {
        return { monitor: 'receivables', kind: 'invoice_due', detail: 'an invoice is due or short-paid' };
      }
      if (s.data['promiseMissed'] === true) return { monitor: 'receivables', kind: 'promise_missed', detail: 'a payment promise was missed' };
      return null;
    },
    stop: (s) => (s.data['settlementMatched'] === true ? 'settlement_matched' : null),
  },
  {
    kind: 'household',
    trigger: (s) => {
      if (s.data['spendThresholdCrossed'] === true) return { monitor: 'household', kind: 'spend_threshold', detail: 'a spend threshold crossed' };
      if (typeof s.data['feeDue'] === 'string' && datePassed(s.nowIso, s.data['feeDue'] as string) && s.data['feePaid'] !== true) {
        return { monitor: 'household', kind: 'fee_due', detail: 'a school fee is due' };
      }
      if (s.data['lowStock'] === true) return { monitor: 'household', kind: 'low_stock', detail: 'a low-stock grocery item' };
      if (s.data['wishlistChanged'] === true) return { monitor: 'household', kind: 'wishlist_change', detail: 'a wishlist change' };
      return null;
    },
    stop: (s) => (s.data['memberAnswered'] === true || s.data['feePaid'] === true ? 'member_answered_or_fee_paid' : null),
  },
  {
    kind: 'trip',
    trigger: (s) => {
      if (typeof s.data['quoteValidUntil'] === 'string' && datePassed(s.nowIso, s.data['quoteValidUntil'] as string)) {
        return { monitor: 'trip', kind: 'quote_expired', detail: 'a fare quote expired' };
      }
      if (s.data['scheduleChanged'] === true) return { monitor: 'trip', kind: 'schedule_change', detail: 'a schedule changed' };
      if (typeof s.data['documentDue'] === 'string' && datePassed(s.nowIso, s.data['documentDue'] as string)) {
        return { monitor: 'trip', kind: 'document_due', detail: 'a document date approaches' };
      }
      return null;
    },
    stop: (s) => (s.data['bookingsVerified'] === true ? 'bookings_verified' : null),
  },
  {
    kind: 'asset',
    trigger: (s) => {
      if (typeof s.data['warrantyEnds'] === 'string' && datePassed(s.nowIso, s.data['warrantyEnds'] as string)) {
        return { monitor: 'asset', kind: 'warranty_deadline', detail: 'a warranty deadline' };
      }
      if (s.data['repeatedFault'] === true) return { monitor: 'asset', kind: 'repeated_fault', detail: 'a repeated fault' };
      if (s.data['partMissing'] === true) return { monitor: 'asset', kind: 'part_missing', detail: 'a missing part' };
      return null;
    },
    stop: (s) => (s.data['serviceInvoiceAttached'] === true ? 'service_invoice_attached' : null),
  },
  {
    kind: 'factory',
    trigger: (s) => {
      if (s.data['readingBeyondThreshold'] === true) return { monitor: 'factory', kind: 'threshold', detail: 'a reading beyond the approved threshold' };
      if (typeof s.data['stockOnHand'] === 'number' && typeof s.data['reorderPoint'] === 'number' && (s.data['stockOnHand'] as number) < (s.data['reorderPoint'] as number)) {
        return { monitor: 'factory', kind: 'reorder_point', detail: 'stock below the reorder point' };
      }
      if (s.data['leadTimeChanged'] === true) return { monitor: 'factory', kind: 'lead_time', detail: 'a replacement lead time changed' };
      return null;
    },
    stop: (s) => (s.data['signOffRecorded'] === true ? 'sign_off_recorded' : null),
  },
  {
    kind: 'office',
    trigger: (s) => {
      if (s.data['replyPending'] === true) return { monitor: 'office', kind: 'reply_pending', detail: 'a reply is pending' };
      if (s.data['meetingsClash'] === true) return { monitor: 'office', kind: 'meetings_clash', detail: 'meetings clash' };
      if (typeof s.data['reimbursementDue'] === 'string' && datePassed(s.nowIso, s.data['reimbursementDue'] as string)) {
        return { monitor: 'office', kind: 'reimbursement_due', detail: 'a reimbursement is due' };
      }
      return null;
    },
    stop: (s) => (s.data['responseFiled'] === true ? 'response_filed' : null),
  },
  {
    kind: 'portfolio',
    trigger: (s) => {
      const price = s.data['priceMinor'] as number | undefined;
      const threshold = s.data['thresholdMinor'] as number | undefined;
      if (price !== undefined && threshold !== undefined && price <= threshold) {
        return { monitor: 'portfolio', kind: 'threshold_crossed', detail: 'an owner-set threshold crossed' };
      }
      if (typeof s.data['thesisReviewDate'] === 'string' && datePassed(s.nowIso, s.data['thesisReviewDate'] as string)) {
        return { monitor: 'portfolio', kind: 'thesis_review', detail: 'a thesis review date arrived' };
      }
      return null;
    },
    stop: (s) => (s.data['reviewRecorded'] === true ? 'review_recorded' : null),
  },
  {
    kind: 'other_roles',
    trigger: (s) => {
      if (typeof s.data['date'] === 'string' && datePassed(s.nowIso, s.data['date'] as string)) {
        return { monitor: 'other_roles', kind: 'date_reminder', detail: 'a date-based reminder' };
      }
      return null;
    },
    stop: (s) => (s.data['resolved'] === true ? 'resolved_by_owner' : null),
  },
];

export function ruleFor(kind: MonitorKind): MonitorRule {
  const rule = RULES.find((r) => r.kind === kind);
  if (rule === undefined) throw new Error(`unknown monitor: ${kind}`);
  return rule;
}

// File freshness (W26): a monitor fed by imports shows the import date and
// asks for a new file past the owner's interval. It never reports "all clear"
// from an old file.
export interface Freshness {
  lastImportAt: string | null;
  stale: boolean;
  needsImport: boolean;
}

export function fileFreshness(lastImportAt: string | null, intervalDays: number, nowIso: string): Freshness {
  if (lastImportAt === null) return { lastImportAt: null, stale: true, needsImport: true };
  const ageMs = Date.parse(nowIso) - Date.parse(lastImportAt);
  const stale = ageMs > intervalDays * 86_400_000;
  return { lastImportAt, stale, needsImport: stale };
}

// W21 data path: a portfolio alert carries the source time and the thesis and
// exposes no order action.
export interface PortfolioAlert {
  sourceTime: string;
  thesis: string;
  actions: readonly string[];
}

export function portfolioAlert(sourceTime: string, thesis: string): PortfolioAlert {
  return { sourceTime, thesis, actions: ['review'] };
}

// Planned-spend estimate: watches × sources × checks per day × price per call.
export function plannedSpendEstimate(items: number, searchesPerItem: number, checksPerDay: number, pricePerCall: number): {
  searchesPerDay: number;
  costPerDayUsd: number;
} {
  const searchesPerDay = items * searchesPerItem * checksPerDay;
  return { searchesPerDay, costPerDayUsd: searchesPerDay * pricePerCall };
}

// Defaults: outside calls off, local alerts on, one alert per crossing, a
// cool-down, no amounts on the lock screen.
export const MONITOR_DEFAULTS = {
  outsideCallsEnabled: false,
  localAlertsEnabled: true,
  alertPerCrossing: 1,
  cooldownMinutes: 360,
  amountsOnLockScreen: false,
} as const;

// Going offline, losing authorisation, a changed price or an expired quote
// invalidates the approvals that depended on them.
export type InvalidationCause = 'offline' | 'auth_lost' | 'price_changed' | 'quote_expired';

export function invalidatesApproval(cause: InvalidationCause): boolean {
  return cause === 'offline' || cause === 'auth_lost' || cause === 'price_changed' || cause === 'quote_expired';
}

export type { Money };
