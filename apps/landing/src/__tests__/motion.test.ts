import { describe, expect, it } from 'vitest';
import { countAt, easeOut, tiltFor } from '../motion';

describe('easeOut', () => {
  it('starts at 0, ends at 1 and clamps outside that range', () => {
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
    expect(easeOut(-1)).toBe(0);
    expect(easeOut(2)).toBe(1);
  });

  it('moves fast first, then settles', () => {
    expect(easeOut(0.5)).toBeGreaterThan(0.5);
  });
});

describe('countAt', () => {
  it('lands exactly on the target', () => {
    expect(countAt(632, 1)).toBe(632);
    expect(countAt(632, 0)).toBe(0);
  });

  it('only shows whole numbers on the way', () => {
    expect(Number.isInteger(countAt(124, 0.37))).toBe(true);
  });
});

describe('tiltFor', () => {
  it('is flat at the centre', () => {
    expect(tiltFor(50, 50, 100, 100, 4)).toEqual({ rx: 0, ry: 0 });
  });

  it('leans toward the pointer, up to the limit', () => {
    expect(tiltFor(100, 0, 100, 100, 4)).toEqual({ rx: 4, ry: 4 });
    expect(tiltFor(0, 100, 100, 100, 4)).toEqual({ rx: -4, ry: -4 });
  });

  it('clamps a pointer outside the box and ignores an empty box', () => {
    expect(tiltFor(500, 50, 100, 100, 4)).toEqual({ rx: 0, ry: 4 });
    expect(tiltFor(10, 10, 0, 100, 4)).toEqual({ rx: 0, ry: 0 });
  });
});
