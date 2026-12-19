import type { Watch } from '@lifeos/contracts';
import type { GapRecord } from '../watch/watch.js';
import { pastEndDate } from '../watch/watch.js';

const HOUR_MS = 3_600_000;

export interface DueJob {
  watchId: string;
  kind: 'check' | 'catch_up';
  gap?: GapRecord;
}

export interface SchedulerState {
  watches: readonly Watch[];
}

// tick is pure: it returns the due jobs. The host owns every timer and calls
// tick through the BackgroundTrigger port. All arithmetic is on UTC instants,
// so daylight-saving transitions cannot move or duplicate a check.
export function tick(now: Date, state: SchedulerState): readonly DueJob[] {
  const nowMs = now.getTime();
  const jobs: DueJob[] = [];
  for (const watch of state.watches) {
    if (watch.state !== 'active') continue;
    if (pastEndDate(now.toISOString(), watch.limits.endDate)) continue;
    if (watch.nextAttemptAt === null) continue;
    const nextMs = Date.parse(watch.nextAttemptAt);
    if (nextMs > nowMs) continue;
    const lastMs = watch.lastCheckedAt === null ? null : Date.parse(watch.lastCheckedAt);
    const intervalMs = watch.everyHours * HOUR_MS;
    const missed =
      lastMs === null ? 0 : Math.max(0, Math.floor((nowMs - lastMs) / intervalMs) - 1);
    if (missed > 0) {
      // After a gap: exactly one catch-up check, with a stored gap record.
      jobs.push({
        watchId: watch.id,
        kind: 'catch_up',
        gap: {
          watchId: watch.id,
          from: new Date(lastMs as number).toISOString(),
          to: now.toISOString(),
          missedChecks: missed,
        },
      });
    } else {
      jobs.push({ watchId: watch.id, kind: 'check' });
    }
  }
  return jobs;
}

export function nextAttempt(afterIso: string, everyHours: number): string {
  return new Date(Date.parse(afterIso) + everyHours * HOUR_MS).toISOString();
}
