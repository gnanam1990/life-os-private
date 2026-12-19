import { CheckCircleIcon, CircleDashedIcon, CircleNotchIcon, WarningIcon, type Icon } from '@phosphor-icons/react';
import { cn } from '../../components/ui/cn.js';
import { lookup, STEP_SENDS, STEPS } from '../copy.js';
import { elapsed } from '../format.js';
import { useOptionalThreadContext } from '../thread-context.js';
import type { StepPart } from '../types.js';

// One 40-tall row per step of outside or long work (pattern after UI-TARS ToolCalls and
// ActionBlock, rebuilt on tokens). A finished step that made an outside call opens its receipt
// row in the canvas. Elapsed time is plain figures; no coloured timing badge.

const STATE: Record<StepPart['state'], { icon: Icon; word: string | null; iconClass: string }> = {
  waiting: { icon: CircleDashedIcon, word: 'Waiting', iconClass: 'text-ink-3' },
  running: { icon: CircleNotchIcon, word: 'Checking…', iconClass: 'animate-spin text-ink-2 [animation-duration:1s] motion-reduce:animate-none' },
  done: { icon: CheckCircleIcon, word: null, iconClass: 'text-success' },
  failed: { icon: WarningIcon, word: 'Failed', iconClass: 'text-danger' },
  not_set_up: { icon: CircleDashedIcon, word: 'Not set up', iconClass: 'text-pink' },
  not_started: { icon: CircleDashedIcon, word: 'Not started', iconClass: 'text-ink-3' },
};

export function StepRow({ part, stopped = false }: { part: StepPart; stopped?: boolean }) {
  const ctx = useOptionalThreadContext();
  // A reply that was stopped shows its unstarted steps as "Not started".
  const state = stopped && (part.state === 'waiting' || part.state === 'running') ? 'not_started' : part.state;
  const meta = STATE[state];
  const Icon = meta.icon;
  const label = lookup(STEPS, part.label);
  const sends = STEP_SENDS[part.label];
  const right = state === 'done' && part.ms !== undefined ? <span className="figures">{elapsed(part.ms)}</span> : meta.word;
  const body = (
    <>
      <Icon aria-hidden="true" className={cn('size-4 shrink-0', meta.iconClass)} />
      <span className="min-w-0 flex-1 truncate text-left">
        <span className="text-small text-ink">{label}</span>
        {sends !== undefined ? <span className="ml-2 hidden text-small text-ink-3 md:inline">{sends}</span> : null}
      </span>
      <span className="shrink-0 text-small text-ink-2">{right}</span>
    </>
  );
  const rowClass = 'flex h-10 w-full items-center gap-3 rounded-chip px-2 -mx-2';
  if (state === 'done' && part.callId !== undefined && ctx !== null) {
    return (
      <button type="button" onClick={() => ctx.openReceipt(part.callId)} aria-label={`${label}, done. Open its receipt row`} className={cn(rowClass, 'transition-colors duration-(--lo-dur-2) ease-out hover:bg-raised')}>
        {body}
      </button>
    );
  }
  return (
    <div className={rowClass} role={state === 'running' ? 'status' : undefined}>
      {body}
    </div>
  );
}
