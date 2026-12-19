import { describe, expect, it } from 'vitest';
import { darkSourceMedia, nextTheme, readStoredTheme, resolveTheme } from '../theme';

describe('resolveTheme', () => {
  it('follows the system when nothing is stored', () => {
    expect(resolveTheme(null, true)).toBe('dark');
    expect(resolveTheme(null, false)).toBe('light');
  });

  it('uses a stored choice over the system', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('ignores a stored value it does not know', () => {
    expect(resolveTheme('sepia', true)).toBe('dark');
  });
});

describe('readStoredTheme', () => {
  it('returns only the two known values', () => {
    expect(readStoredTheme('dark')).toBe('dark');
    expect(readStoredTheme('light')).toBe('light');
    expect(readStoredTheme('')).toBeNull();
    expect(readStoredTheme(null)).toBeNull();
  });
});

describe('nextTheme', () => {
  it('flips between light and dark', () => {
    expect(nextTheme('light')).toBe('dark');
    expect(nextTheme('dark')).toBe('light');
  });
});

describe('darkSourceMedia', () => {
  it('leaves screenshots on the system query until the visitor chooses', () => {
    expect(darkSourceMedia(null)).toBe('(prefers-color-scheme: dark)');
  });

  it('pins screenshots to the chosen theme', () => {
    expect(darkSourceMedia('dark')).toBe('all');
    expect(darkSourceMedia('light')).toBe('not all');
  });

  it('keeps a viewport scope on screen-size screenshots', () => {
    const phone = '(max-width: 767px)';
    expect(darkSourceMedia(null, phone)).toBe('(max-width: 767px) and (prefers-color-scheme: dark)');
    expect(darkSourceMedia('dark', phone)).toBe(phone);
    expect(darkSourceMedia('light', phone)).toBe('not all');
  });
});
