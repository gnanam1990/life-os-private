import type { LookupBroker, LookupResult, Money, Watch } from '@lifeos/contracts';
import {
  CROSSING_RULE,
  callsTodayReached,
  crossingEventVersion,
  fingerprintFor,
  isTargetMet,
  pauseAtCap,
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

function isPricedItem(item: unknown): item is { price: Money | null } {
  return typeof item === 'object' && item !== null && 'price' in item;
}

function priceFrom(result: LookupResult): Money | null {
  for (const item of result.items) {
    if (isPricedItem(item) && item.price !== null) return item.price;
  }
  return null;
}

export async function runCheck(watch: Watch, now: Date, deps: CheckDeps): Promise<CheckOutcome> {
  const at = now.toISOString();
  if (callsTodayReached(deps.callsToday, watch.limits.callsPerDay)) {
    return {
      watch: pauseAtCap(watch, at),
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
    maxCostUsd: watch.limits.totalSpendUsd - deps.spentUsd,
    vaultId: watch.vaultId,
    caseId: watch.caseId,
    idempotencyKey: deps.idempotencyKey,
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
  const price = priceFrom(result);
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
