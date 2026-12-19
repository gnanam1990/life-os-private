import { describe, expect, it } from 'vitest';
import { activeStep } from '../steps';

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
