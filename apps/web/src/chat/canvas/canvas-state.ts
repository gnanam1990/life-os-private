import { CASE_TABS, type CaseTab } from '../../router.js';

// Canvas state, kept per thread (CHAT-UI 1.6, pattern after UI-TARS WorkspacePanel modes).
// `autoOpened` records that the first board already opened the canvas once on a wide screen;
// after the owner closes it, only "Open board" opens it again. `keepOpen` is the pin toggle.

export type CanvasTab = CaseTab;
export const CANVAS_TABS: readonly CanvasTab[] = CASE_TABS;

export const CANVAS_TAB_LABELS: Readonly<Record<CanvasTab, string>> = {
  capture: 'Capture',
  compare: 'Compare',
  plan: 'Plan impact',
  opinions: 'Opinions',
  decide: 'Decide',
  receipt: 'Receipt',
  outcome: 'Outcome',
};

export interface CanvasState {
  open: boolean;
  tab: CanvasTab;
  autoOpened: boolean;
  keepOpen: boolean;
}

export const CLOSED: CanvasState = { open: false, tab: 'compare', autoOpened: false, keepOpen: false };

const STATE_KEY = 'lifeos.chat.canvas.';
const WIDTH_KEY = 'lifeos.chat.canvasWidth';
export const CANVAS_MIN = 480;
export const CANVAS_MAX = 720;
export const CANVAS_DEFAULT = 560;

function storage(): Storage | null {
  return typeof localStorage === 'undefined' ? null : localStorage;
}

export function readCanvas(threadId: string): CanvasState {
  try {
    const raw = storage()?.getItem(STATE_KEY + threadId);
    if (raw === null || raw === undefined) return CLOSED;
    const v = JSON.parse(raw) as Partial<CanvasState>;
    return {
      open: v.open === true,
      tab: CANVAS_TABS.includes(v.tab as CanvasTab) ? (v.tab as CanvasTab) : 'compare',
      autoOpened: v.autoOpened === true,
      keepOpen: v.keepOpen === true,
    };
  } catch {
    return CLOSED;
  }
}

export function writeCanvas(threadId: string, state: CanvasState): void {
  storage()?.setItem(STATE_KEY + threadId, JSON.stringify(state));
}

export function clampWidth(width: number): number {
  return Math.min(CANVAS_MAX, Math.max(CANVAS_MIN, Math.round(width)));
}

export function readWidth(): number {
  const raw = Number(storage()?.getItem(WIDTH_KEY));
  return Number.isFinite(raw) && raw > 0 ? clampWidth(raw) : CANVAS_DEFAULT;
}

export function writeWidth(width: number): void {
  storage()?.setItem(WIDTH_KEY, String(clampWidth(width)));
}

/** The first board on a wide screen opens the canvas once per thread; never on phone or medium. */
export function shouldAutoOpen(state: CanvasState, hasBoard: boolean, wide: boolean): boolean {
  return wide && hasBoard && !state.open && !state.autoOpened;
}
