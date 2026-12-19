// Small pure helpers for the page's motion, kept apart so they can be tested.

/** Ease-out cubic, matching the feel of the token curve cubic-bezier(0.2, 0, 0, 1). */
export function easeOut(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - (1 - clamped) ** 3;
}

/** The figure to show at time `t` (0 to 1) while counting up to `target`. */
export function countAt(target: number, t: number): number {
  return Math.round(target * easeOut(t));
}

/** Tilt angles in degrees for a pointer at (x, y) inside a box of width w and height h. */
export function tiltFor(x: number, y: number, w: number, h: number, max: number): { rx: number; ry: number } {
  if (w <= 0 || h <= 0) return { rx: 0, ry: 0 };
  const nx = Math.min(1, Math.max(0, x / w)) * 2 - 1;
  const ny = Math.min(1, Math.max(0, y / h)) * 2 - 1;
  const round = (n: number): number => Math.round(n * 100) / 100 + 0;
  return { rx: round(-ny * max), ry: round(nx * max) };
}
