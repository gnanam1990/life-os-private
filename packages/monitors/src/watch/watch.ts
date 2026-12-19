import type { Money, Watch } from '@lifeos/contracts';

export interface Observation {
  watchId: string;
  price: Money;
  at: string;
  sourceEndpoint: string;
  costUsd: number;
  runId: string;
}

export interface GapRecord {
  watchId: string;
  from: string;
  to: string;
  missedChecks: number;
}

export const CROSSING_RULE = 'price_at_or_below_target';

export function isTargetMet(price: Money, target: Money): boolean {
  if (price.currency !== target.currency) return false;
  return price.amountMinor <= target.amountMinor;
}

// Fingerprint = workspace + subject + event version + rule (02-TDD.md §7.5).
export function fingerprintFor(
  workspaceId: string,
  subjectKey: string,
  eventVersion: number,
  rule: string,
): string {
  return `${workspaceId}:${subjectKey}:${eventVersion}:${rule}`;
}

// One alert per crossing. A material improvement (a strictly lower price)
// reopens the alert with a new event version.
export function crossingEventVersion(observations: readonly Observation[], target: Money): number {
  const met = observations.filter((o) => isTargetMet(o.price, target));
  if (met.length === 0) return 0;
  let best = met[0] as Observation;
  let improvements = 0;
  for (const o of met) {
    if (o.price.amountMinor < best.price.amountMinor) {
      improvements += 1;
      best = o;
    }
  }
  return 1 + improvements;
}

export function spendCapReached(spentUsd: number, capUsd: number): boolean {
  return spentUsd >= capUsd;
}

export function pastEndDate(nowIso: string, endDate: string): boolean {
  return nowIso.slice(0, 10) > endDate;
}

export function plannedDailySpendUsd(watches: number, sources: number, checksPerDay: number, pricePerCall: number): number {
  return watches * sources * checksPerDay * pricePerCall;
}

export function callsTodayReached(callsToday: number, limit: number): boolean {
  return callsToday >= limit;
}

// Alert text is built in code and carries the plan state (plan §11).
export function alertText(shortfall: Money | null): string {
  if (shortfall === null) return 'Target met. Replacing now fits your plans.';
  const major = (Math.abs(shortfall.amountMinor) / 100).toFixed(2);
  return `Target met. Replacing now leaves you ${major} ${shortfall.currency} short.`;
}

// The notification body sent to the Notifier port carries no amounts or names.
export function notificationBody(): string {
  return 'A watched price crossed your target. Open Life OS to see what it does to your plans.';
}

export type TargetEdit = { kind: 'manual_change'; at: string; previous: Money; next: Money };

export function editTarget(watch: Watch, next: Money, at: string): { watch: Watch; edit: TargetEdit } {
  return {
    watch: { ...watch, target: next, revision: watch.revision + 1, updatedAt: at },
    edit: { kind: 'manual_change', at, previous: watch.target, next },
  };
}

export type WatchStateTransition =
  | { from: 'active'; to: 'capped' }
  | { from: 'active' | 'paused'; to: 'stopped' };

export function pauseAtCap(watch: Watch, at: string): Watch {
  return { ...watch, state: 'capped', nextAttemptAt: null, revision: watch.revision + 1, updatedAt: at };
}

export function markStale(watch: Watch): Watch {
  // A failed source means unknown; the watch itself keeps its last dated value.
  return watch;
}
