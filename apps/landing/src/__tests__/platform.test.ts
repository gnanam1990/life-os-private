import { describe, expect, it } from 'vitest';
import { platformFor } from '../platform';

describe('platformFor', () => {
  it('finds the desktop systems', () => {
    expect(platformFor('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36')).toBe('windows');
    expect(platformFor('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15')).toBe('macos');
    expect(platformFor('', 'macOS')).toBe('macos');
  });

  it('finds Android before the Linux it runs on', () => {
    expect(platformFor('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36')).toBe('android');
  });

  it('recommends nothing on iPhone or an unknown system', () => {
    expect(platformFor('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBeNull();
    expect(platformFor('Mozilla/5.0 (X11; Linux x86_64)')).toBeNull();
  });
});
