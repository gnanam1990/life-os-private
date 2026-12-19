import { CheckIcon, WarningIcon } from '@phosphor-icons/react';
import { Progress as ProgressPrimitive } from 'radix-ui';
import { cn } from './cn.js';

// Progress: a single goal as a thin ink bar with its numbers in words.
// Steps: an ordered list of named steps (agent progress, restore) where each
// step says its state in words, not only with a mark.

export interface ProgressProps {
  value: number;
  max: number;
  /** Accessible name and visible label, e.g. "Backup". */
  label: string;
  /** Visible text for the value, e.g. "3 of 5 files". */
  valueText: string;
  className?: string | undefined;
}

export function Progress({ value, max, label, valueText, className }: ProgressProps) {
  const fraction = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-4 text-small">
        <span className="text-ink">{label}</span>
        <span className="figures text-ink-2">{valueText}</span>
      </div>
      <ProgressPrimitive.Root
        value={value}
        max={max}
        aria-label={label}
        aria-valuetext={valueText}
        className="relative h-1 w-full overflow-hidden rounded-pill bg-raised"
      >
        <ProgressPrimitive.Indicator
          className="h-full w-full origin-left bg-ink transition-transform duration-(--lo-dur-3) ease-in-out"
          style={{ transform: `scaleX(${fraction})` }}
        />
      </ProgressPrimitive.Root>
    </div>
  );
}

export type StepState = 'done' | 'current' | 'waiting' | 'failed';

export interface Step {
  id: string;
  label: string;
  state: StepState;
  /** Optional detail line, e.g. a time or a reason. */
  detail?: string | undefined;
}

const STEP_WORD: Record<StepState, string> = {
  done: 'Done',
  current: 'In progress',
  waiting: 'Waiting',
  failed: 'Failed',
};

export function Steps({ steps, label, className }: { steps: readonly Step[]; label: string; className?: string }) {
  return (
    <ol aria-label={label} className={cn('flex flex-col', className)}>
      {steps.map((s, i) => (
        <li key={s.id} aria-current={s.state === 'current' ? 'step' : undefined} className="flex gap-3">
          <div className="flex flex-col items-center">
            <span
              aria-hidden="true"
              className={cn(
                'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-pill border text-caption',
                s.state === 'done' && 'border-ink bg-ink text-ink-inverse',
                s.state === 'current' && 'border-ink bg-card text-ink',
                s.state === 'waiting' && 'border-line-strong text-ink-3',
                s.state === 'failed' && 'border-danger',
              )}
            >
              {s.state === 'done' ? (
                <CheckIcon className="size-3" />
              ) : s.state === 'failed' ? (
                <WarningIcon className="size-3 text-danger" />
              ) : (
                <span className="figures">{i + 1}</span>
              )}
            </span>
            {i < steps.length - 1 ? <span aria-hidden="true" className="my-1 w-px flex-1 bg-line-strong" /> : null}
          </div>
          <div className="flex min-w-0 flex-col pb-4">
            <span className="text-body text-ink">{s.label}</span>
            <span className="text-small text-ink-2">
              {STEP_WORD[s.state]}
              {s.detail !== undefined ? ` · ${s.detail}` : ''}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}
