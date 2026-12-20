import { describe, expect, it } from 'vitest';
import { initialWindowSize } from '../window-size.js';

// Acceptance 0.1.0: the Windows build opened at Electron's 800x600, where the board panel and the
// thread barely fit. The window opens at a desktop size, never larger than the screen's work area.

describe('initialWindowSize', () => {
  it('opens at 1280x820 on a screen that has room', () => {
    expect(initialWindowSize({ width: 1920, height: 1040 })).toEqual({ width: 1280, height: 820, minWidth: 900, minHeight: 600 });
  });

  it('is clamped to a smaller screen, minimum included', () => {
    expect(initialWindowSize({ width: 1366, height: 728 })).toEqual({ width: 1280, height: 728, minWidth: 900, minHeight: 600 });
    expect(initialWindowSize({ width: 800, height: 560 })).toEqual({ width: 800, height: 560, minWidth: 800, minHeight: 560 });
  });
});
