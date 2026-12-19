// Which walkthrough step is in view. Each band is a step's box relative to the
// viewport; the active step is the one that crosses the reading line. Before
// the list reaches the line the first step holds, after it the last one does.

export interface Band {
  readonly top: number;
  readonly bottom: number;
}

export function activeStep(bands: readonly Band[], line: number): number {
  if (bands.length === 0) return 0;
  const crossing = bands.findIndex((b) => b.top <= line && b.bottom > line);
  if (crossing !== -1) return crossing;
  const passed = bands.filter((b) => b.bottom <= line).length;
  // In a gap between two steps the earlier one holds.
  return Math.max(0, passed - 1);
}
