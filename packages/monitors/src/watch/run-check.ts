import type { LookupBroker, LookupResult, Money, Watch } from '@lifeos/contracts';
import {
  CROSSING_RULE,
  callsTodayReached,
  crossingEventVersion,
  fingerprintFor,
  isTargetMet,
  spendCapReached,
  type Observation,
} from './watch.js';
import { nextAttempt } from '../scheduler/scheduler.js';

export interface CheckOutcome {
  watch: Watch;
  observation: Observation | null;
  alertFingerprint: string | null;
  stale: boolean;
}

export interface CheckDeps {
  broker: LookupBroker;
  callsToday: number;
  spentUsd: number;
  idempotencyKey: string;
  runId: string;
  // Every earlier observation of this watch, oldest first. The crossing event
  // version counts improvements across the whole history, not just this run.
  history: readonly Observation[];
  // Billed cost lives on the outbound-call receipt, not on the lookup result.
  receiptCostUsd: (receiptId: string) => number;
}

function isMoney(value: unknown): value is Money {
  if (value === null || typeof value !== 'object') return false;
  const v = value as { amountMinor?: unknown; currency?: unknown };
  return typeof v.amountMinor === 'number' && Number.isInteger(v.amountMinor) && typeof v.currency === 'string';
}

// A listing only counts when it is the watched item: in stock, and any model
// or condition the source states must match the subject. Numeric or text
// prices are not Money and never become an observation.
function itemMatchesSubject(item: Record<string, unknown>, watch: Watch): boolean {
  if (item['inStock'] === false) return false;
  const model = item['modelNumber'] ?? item['model'];
  if (typeof model === 'string' && !model.includes(watch.subject.modelNumber)) return false;
  const condition = item['condition'];
  if (typeof condition === 'string' && condition !== watch.subject.condition) return false;
  return true;
}

function priceFrom(result: LookupResult, watch: Watch): Money | null {
  for (const item of result.items) {
    if (typeof item !== 'object' || item === null) continue;
    const rec = item as Record<string, unknown>;
    if (!isMoney(rec['price']) || !itemMatchesSubject(rec, watch)) continue;
    return rec['price'];
  }
  return null;
}

export async function runCheck(watch: Watch, now: Date, deps: CheckDeps): Promise<CheckOutcome> {
  const at = now.toISOString();
  if (callsTodayReached(deps.callsToday, watch.limits.callsPerDay)) {
    // The daily allowance resets at midnight: the watch pauses until then, it
    // is not capped forever.
    const midnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
    return {
      watch: { ...watch, nextAttemptAt: midnight.toISOString(), revision: watch.revision + 1, updatedAt: at },
      observation: null,
      alertFingerprint: watch.alertFingerprint,
      stale: false,
    };
  }
  const result = await deps.broker.run({
    kind: 'price',
    fields: {
      query: `${watch.subject.modelNumber} ${watch.subject.condition}`,
      modelNumber: watch.subject.modelNumber,
      currency: watch.target.currency,
    },
    // Caps and spend are billed to six decimal places; compute in micro-dollars
    // so the cap sent to Monid is never a long binary float.
    // Floor, never round: the cap passed to Monid must not exceed the remaining budget.
    maxCostUsd: Math.floor((watch.limits.totalSpendUsd - deps.spentUsd) * 1e6) / 1e6,
    vaultId: watch.vaultId,
    caseId: watch.caseId,
    idempotencyKey: deps.idempotencyKey,
    receiptPurpose: `watch:${watch.id}`,
  });
  if (result.status !== 'ok') {
    // A failed source means unknown: the last dated value stays, marked stale.
    return {
      watch: { ...watch, nextAttemptAt: nextAttempt(at, watch.everyHours), revision: watch.revision + 1, updatedAt: at },
      observation: null,
      alertFingerprint: watch.alertFingerprint,
      stale: true,
    };
  }
  const price = priceFrom(result, watch);
  const observation: Observation | null =
    price === null
      ? null
      : {
          watchId: watch.id,
          price,
          at,
          sourceEndpoint: result.endpointUsed ?? 'unknown',
          costUsd: result.receiptId !== undefined ? deps.receiptCostUsd(result.receiptId) : 0,
          runId: deps.runId,
        };
  const newSpent = deps.spentUsd + (observation?.costUsd ?? 0);
  const capped = spendCapReached(newSpent, watch.limits.totalSpendUsd);
  let next: Watch = {
    ...watch,
    lastCheckedAt: at,
    nextAttemptAt: capped ? null : nextAttempt(at, watch.everyHours),
    state: capped ? 'capped' : watch.state,
    revision: watch.revision + 1,
    updatedAt: at,
  };
  let alertFingerprint: string | null = watch.alertFingerprint;
  if (observation !== null && isTargetMet(observation.price, watch.target)) {
    const version = crossingEventVersion([...deps.history, observation], watch.target);
    const subjectKey = `${watch.subject.modelNumber}:${watch.subject.market}`;
    alertFingerprint = fingerprintFor(watch.vaultId, subjectKey, version, CROSSING_RULE);
    next = { ...next, alertFingerprint };
  }
  return { watch: next, observation, alertFingerprint, stale: false };
}
