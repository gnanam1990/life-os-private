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

/** How far the reading line has travelled down the rail, from 0 to 1. */
export function railProgress(band: Band, line: number): number {
  const height = band.bottom - band.top;
  if (height <= 0) return 0;
  return Math.min(1, Math.max(0, (line - band.top) / height));
}
