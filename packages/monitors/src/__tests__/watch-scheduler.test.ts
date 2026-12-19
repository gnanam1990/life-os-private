import { describe, expect, it } from 'vitest';
import type { LookupResult, Watch } from '@lifeos/contracts';
import { nextAttempt, tick } from '../scheduler/scheduler.js';
import {
  alertText,
  callsTodayReached,
  crossingEventVersion,
  editTarget,
  fingerprintFor,
  isTargetMet,
  notificationBody,
  pauseAtCap,
  plannedDailySpendUsd,
  type Observation,
} from '../watch/watch.js';
import { runCheck } from '../watch/run-check.js';

const VAULT = `vault_${'0'.repeat(25)}1`;
const CASE = `case_${'0'.repeat(25)}1`;

function usd(minor: number) {
  return { amountMinor: minor, currency: 'USD' };
}

function watch(overrides: Partial<Watch> = {}): Watch {
  return {
    id: `watch_${'0'.repeat(25)}1`,
    caseId: CASE,
    subject: { modelNumber: 'X200', market: 'US', condition: 'new' },
    target: usd(60000),
    everyHours: 6,
    limits: { callsPerDay: 4, totalSpendUsd: 1, endDate: '2027-01-31' },
    state: 'active',
    nextAttemptAt: '2026-12-19T00:00:00.000Z',
    lastCheckedAt: null,
    alertFingerprint: null,
    vaultId: VAULT,
    revision: 1,
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    ...overrides,
  };
}

function brokerResult(priceMinor: number | null, status: LookupResult['status'] = 'ok'): LookupResult {
  return {
    status,
    items: priceMinor === null ? [] : [{ price: usd(priceMinor) }],
    observedAt: '2026-12-19T00:00:00.000Z',
    fromCache: false,
    endpointUsed: 'shop-search',
    receiptId: `call_${'0'.repeat(25)}1`,
  };
}

function depsFor(priceMinor: number | null, status: LookupResult['status'] = 'ok') {
  const result = brokerResult(priceMinor, status);
  return {
    broker: { run: async () => result },
    callsToday: 0,
    spentUsd: 0,
    idempotencyKey: `idem_${'0'.repeat(20)}`,
    runId: `run_${'0'.repeat(20)}`,
    history: [],
    receiptCostUsd: () => 0.0021,
  };
}

describe('tick', () => {
  it('returns due active watches only', () => {
    const now = new Date('2026-12-19T01:00:00.000Z');
    const jobs = tick(now, {
      watches: [
        watch(),
        watch({ id: `watch_${'0'.repeat(25)}2`, state: 'paused' }),
        watch({ id: `watch_${'0'.repeat(25)}3`, nextAttemptAt: '2026-12-19T05:00:00.000Z' }),
        watch({ id: `watch_${'0'.repeat(25)}4`, limits: { callsPerDay: 4, totalSpendUsd: 1, endDate: '2026-12-18' } }),
      ],
    });
    expect(jobs.map((j) => j.watchId)).toEqual([`watch_${'0'.repeat(25)}1`]);
    expect(jobs[0]?.kind).toBe('check');
  });

  it('T21: asleep through two checks produces one catch-up with a gap record', () => {
    const w = watch({ lastCheckedAt: '2026-12-18T00:00:00.000Z', nextAttemptAt: '2026-12-18T06:00:00.000Z' });
    // 18 hours later = three intervals passed, two missed.
    const now = new Date('2026-12-18T18:00:00.000Z');
    const jobs = tick(now, { watches: [w] });
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.kind).toBe('catch_up');
    expect(jobs[0]?.gap?.missedChecks).toBe(2);
    expect(jobs[0]?.gap?.from).toBe('2026-12-18T00:00:00.000Z');
  });

  it('UTC arithmetic ignores daylight-saving transitions', () => {
    // US DST spring forward 2026-03-08: local time jumps, UTC does not.
    const before = '2026-03-08T06:00:00.000Z';
    const after = nextAttempt(before, 6);
    expect(Date.parse(after) - Date.parse(before)).toBe(6 * 3_600_000);
  });
});

describe('run check', () => {
  it('stores an observation with source endpoint, cost and run id', async () => {
    const out = await runCheck(watch(), new Date('2026-12-19T00:00:00.000Z'), depsFor(70000));
    expect(out.observation?.price.amountMinor).toBe(70000);
    expect(out.observation?.sourceEndpoint).toBe('shop-search');
    expect(out.observation?.costUsd).toBe(0.0021);
    expect(out.watch.lastCheckedAt).toBe('2026-12-19T00:00:00.000Z');
    expect(out.watch.nextAttemptAt).toBe('2026-12-19T06:00:00.000Z');
  });

  it('a text or numeric price never becomes an observation', async () => {
    const result = brokerResult(null);
    result.items = [{ price: 59900 }, { price: '599.00' }];
    const out = await runCheck(watch(), new Date('2026-12-19T00:00:00.000Z'), { ...depsFor(null), broker: { run: async () => result } });
    expect(out.observation).toBeNull();
  });

  it('a listing of a different model or condition, or out of stock, never meets the target', async () => {
    for (const bad of [
      { price: usd(59000), modelNumber: 'X300' },
      { price: usd(59000), condition: 'refurbished' },
      { price: usd(59000), inStock: false },
    ]) {
      const result = brokerResult(null);
      result.items = [bad];
      const out = await runCheck(watch(), new Date('2026-12-19T00:00:00.000Z'), { ...depsFor(null), broker: { run: async () => result } });
      expect(out.observation).toBeNull();
      expect(out.alertFingerprint).toBeNull();
    }
    const good = brokerResult(null);
    good.items = [{ price: usd(59000), modelNumber: 'X200', condition: 'new', inStock: true }];
    const out = await runCheck(watch(), new Date('2026-12-19T00:00:00.000Z'), { ...depsFor(null), broker: { run: async () => good } });
    expect(out.observation?.price.amountMinor).toBe(59000);
    expect(out.alertFingerprint).not.toBeNull();
  });

  it('T07: target met while replace is a shortfall — alert carries the plan state, no purchase request', async () => {
    const out = await runCheck(watch(), new Date('2026-12-19T00:00:00.000Z'), depsFor(59000));
    expect(out.alertFingerprint).not.toBeNull();
    expect(out.watch.alertFingerprint).toBe(out.alertFingerprint);
    const text = alertText(usd(15000));
    expect(text).toBe('Target met. Replacing now leaves you 150.00 USD short.');
    expect(text).not.toContain('buy');
    expect(notificationBody()).not.toMatch(/\d/);
  });

  it('a failed source means unknown: stale, no observation, watch keeps its values', async () => {
    const out = await runCheck(watch(), new Date('2026-12-19T00:00:00.000Z'), depsFor(null, 'failed'));
    expect(out.stale).toBe(true);
    expect(out.observation).toBeNull();
    expect(out.watch.lastCheckedAt).toBeNull();
    expect(out.watch.nextAttemptAt).toBe('2026-12-19T06:00:00.000Z');
  });

  it('pauses at the spend cap and at the calls-per-day limit', async () => {
    const capped = await runCheck(watch(), new Date('2026-12-19T00:00:00.000Z'), { ...depsFor(59000), spentUsd: 1 });
    expect(capped.watch.state).toBe('capped');
    expect(capped.watch.nextAttemptAt).toBeNull();

    // The calls-per-day limit pauses the watch only until the allowance resets
    // at midnight; it is not capped forever.
    const dayLimit = await runCheck(watch(), new Date('2026-12-19T00:00:00.000Z'), { ...depsFor(59000), callsToday: 4 });
    expect(dayLimit.watch.state).not.toBe('capped');
    expect(dayLimit.watch.nextAttemptAt).toBe('2026-12-20T00:00:00.000Z');
  });
});

describe('alert dedupe', () => {
  it('a duplicate crossing raises one alert; a material improvement reopens it', () => {
    const target = usd(60000);
    const first: Observation = { watchId: 'w', price: usd(59000), at: 'a', sourceEndpoint: 's', costUsd: 0, runId: 'r' };
    const duplicate: Observation = { ...first, price: usd(59500), at: 'b' };
    const improvement: Observation = { ...first, price: usd(50000), at: 'c' };
    expect(crossingEventVersion([], target)).toBe(0);
    expect(crossingEventVersion([first], target)).toBe(1);
    expect(crossingEventVersion([first, duplicate], target)).toBe(1);
    expect(crossingEventVersion([first, duplicate, improvement], target)).toBe(2);
    const fp1 = fingerprintFor('ws1', 'X200:US', 1, 'price_at_or_below_target');
    expect(fp1).toBe('ws1:X200:US:1:price_at_or_below_target');
    expect(fingerprintFor('ws1', 'X200:US', 2, 'price_at_or_below_target')).not.toBe(fp1);
  });

  it('a threshold edit is labelled a manual change', () => {
    const w = watch();
    const { watch: edited, edit } = editTarget(w, usd(55000), '2026-12-19T01:00:00.000Z');
    expect(edit.kind).toBe('manual_change');
    expect(edit.previous.amountMinor).toBe(60000);
    expect(edited.target.amountMinor).toBe(55000);
    expect(edited.revision).toBe(2);
  });
});

describe('helpers', () => {
  it('cost estimate and limits', () => {
    expect(plannedDailySpendUsd(1, 1, 4, 0.0021)).toBeCloseTo(0.0084);
    expect(callsTodayReached(4, 4)).toBe(true);
    expect(callsTodayReached(3, 4)).toBe(false);
    expect(isTargetMet(usd(60000), usd(60000))).toBe(true);
    expect(isTargetMet(usd(60001), usd(60000))).toBe(false);
    expect(isTargetMet({ amountMinor: 5, currency: 'EUR' }, usd(60000))).toBe(false);
    const capped = pauseAtCap(watch(), '2026-12-19T00:00:00.000Z');
    expect(capped.state).toBe('capped');
  });
});
