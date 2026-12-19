import { describe, expect, it } from 'vitest';
import { reviewIsDue } from '../memory-utils.js';

describe('reviewIsDue', () => {
  it('uses local midnight for a date-only review date', () => {
    expect(reviewIsDue('2026-12-19', '2026-12-19T00:00:00Z', 'America/Los_Angeles')).toBe(false);
    expect(reviewIsDue('2026-12-19', '2026-12-19T00:00:00Z', 'Asia/Kolkata')).toBe(true);
    expect(reviewIsDue('2026-12-19', '2026-12-19T08:00:00Z', 'America/Los_Angeles')).toBe(true);
  });

  it('compares date-time review dates as instants', () => {
    expect(reviewIsDue('2026-12-19T12:00:00Z', '2026-12-19T11:59:59Z', 'America/Los_Angeles')).toBe(false);
    expect(reviewIsDue('2026-12-19T12:00:00Z', '2026-12-19T12:00:00Z', 'America/Los_Angeles')).toBe(true);
  });
});
