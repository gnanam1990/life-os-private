import { describe, expect, it } from 'vitest';
import type { Episode } from '@lifeos/contracts';
import { caseTitlesById, episodeTitle, reviewIsDue } from '../memory-utils.js';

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

describe('episodeTitle', () => {
  const caseId = `case_${'2'.repeat(26)}`;
  const base = { caseId, alternatives: [] } as unknown as Episode;

  it('uses the case title made from the objective when the case is known', () => {
    const titles = caseTitlesById([{ id: caseId, objective: 'Should I renew the car insurance or switch? The renewal is up next week.' }]);
    expect(episodeTitle(base, titles)).toBe('Should I renew the car insurance or switch?');
  });

  it('never prints the placeholder "a decision"', () => {
    expect(episodeTitle(base)).not.toMatch(/a decision/);
    expect(episodeTitle(base)).toBe('Decision');
  });

  it('names the options when the case is unknown but the alternatives are recorded', () => {
    expect(episodeTitle({ ...base, alternatives: ['repair', 'replace'] })).toBe('Decision: repair or replace');
  });

  it('ignores case rows that are not well formed', () => {
    expect(caseTitlesById(null).size).toBe(0);
    expect(caseTitlesById([{ id: 1 }, 'x']).size).toBe(0);
  });
});
