import { describe, expect, it } from 'vitest';
import { activeStep, railProgress } from '../steps';

const bands = [
  { top: -400, bottom: -40 },
  { top: -40, bottom: 320 },
  { top: 320, bottom: 680 },
  { top: 680, bottom: 1040 },
];

describe('activeStep', () => {
  it('picks the step that crosses the reading line', () => {
    expect(activeStep(bands, 400)).toBe(2);
    expect(activeStep(bands, 100)).toBe(1);
  });

  it('holds the first step before the list reaches the line', () => {
    expect(activeStep(bands.map((b) => ({ top: b.top + 2000, bottom: b.bottom + 2000 })), 400)).toBe(0);
  });

  it('holds the last step after the list has passed the line', () => {
    expect(activeStep(bands.map((b) => ({ top: b.top - 3000, bottom: b.bottom - 3000 })), 400)).toBe(3);
  });

  it('returns 0 for an empty list', () => {
    expect(activeStep([], 400)).toBe(0);
  });
});

describe('railProgress', () => {
  it('is 0 before the rail reaches the line, 1 after it has passed', () => {
    expect(railProgress({ top: 500, bottom: 1500 }, 400)).toBe(0);
    expect(railProgress({ top: -1500, bottom: -500 }, 400)).toBe(1);
  });

  it('is the share of the rail above the line', () => {
    expect(railProgress({ top: 0, bottom: 1000 }, 250)).toBe(0.25);
  });

  it('is 0 for an empty rail', () => {
    expect(railProgress({ top: 10, bottom: 10 }, 400)).toBe(0);
  });
});
