// The window's first size: a desktop size that shows the thread and the board side by side,
// never larger than the screen's work area. Without it Electron opens Windows and Linux at
// 800x600 (acceptance 0.1.0).

export interface WorkArea {
  width: number;
  height: number;
}

const WIDTH = 1280;
const HEIGHT = 820;
// Above Tailwind's md breakpoint (768px), so the rail, not the phone layout, shows.
const MIN_WIDTH = 900;
const MIN_HEIGHT = 600;

export function initialWindowSize(area: WorkArea): { width: number; height: number; minWidth: number; minHeight: number } {
  const width = Math.min(WIDTH, Math.floor(area.width));
  const height = Math.min(HEIGHT, Math.floor(area.height));
  return { width, height, minWidth: Math.min(MIN_WIDTH, width), minHeight: Math.min(MIN_HEIGHT, height) };
}
