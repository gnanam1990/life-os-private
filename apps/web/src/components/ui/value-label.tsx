import { cn } from './cn.js';
import { VALUE_LABELS, type ValueLabelKind } from './labels.js';
import { Tooltip } from './tooltip.js';

// ValueLabel: the provenance of one value, as an icon AND a word, plus the
// time for observed and stale values. There is no icon-only form.
//
//   inline (default)  rows and tables: 16px icon, caption word, time in ink-3
//   chip              only when there is an evidence ID; it is then a button
//                     that opens the source (`onOpenEvidence`)
//
// Accessible name: "Observed, 2 hours ago". When `exactTime` is given it is
// shown on hover and keyboard focus, and read by screen readers.

export interface ValueLabelProps {
  label: ValueLabelKind;
  /** Relative time from code, e.g. "2 hours ago". */
  time?: string | undefined;
  /** Exact time in the owner's timezone, e.g. "19 Dec 2026, 14:05". */
  exactTime?: string | undefined;
  /** ISO timestamp for the <time> element. */
  dateTime?: string | undefined;
  evidenceId?: string | undefined;
  onOpenEvidence?: ((evidenceId: string) => void) | undefined;
  className?: string | undefined;
}

/** A visible middle dot that screen readers hear as a comma. */
function Separator() {
  return (
    <>
      <span aria-hidden="true">·</span>
      <span className="sr-only">{', '}</span>
    </>
  );
}

export function valueLabelName(label: ValueLabelKind, time?: string): string {
  const word = VALUE_LABELS[label].word;
  return time === undefined ? word : `${word}, ${time}`;
}

export function ValueLabel({ label, time, exactTime, dateTime, evidenceId, onOpenEvidence, className }: ValueLabelProps) {
  const meta = VALUE_LABELS[label];
  const Icon = meta.icon;
  const icon = <Icon aria-hidden="true" className={cn('size-4 shrink-0', meta.iconClass)} />;
  const timeText =
    time === undefined ? null : (
      <time dateTime={dateTime} className="text-ink-3">
        {time}
        {exactTime !== undefined ? <span className="sr-only">{`, ${exactTime}`}</span> : null}
      </time>
    );

  if (evidenceId !== undefined && onOpenEvidence !== undefined) {
    return (
      <button
        type="button"
        data-label={label}
        data-evidence-id={evidenceId}
        onClick={() => onOpenEvidence(evidenceId)}
        title={exactTime}
        className={cn(
          'relative inline-flex h-7 items-center gap-1 rounded-chip bg-chip px-2.5 text-caption text-ink',
          'transition-colors duration-(--lo-dur-2) ease-out hover:bg-line-strong',
          "pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-2 pointer-coarse:after:content-['']",
          className,
        )}
      >
        {icon}
        <span>{meta.word}</span>
        {timeText !== null ? <Separator /> : null}
        {timeText}
      </button>
    );
  }

  const body = (
    <span data-label={label} className={cn('inline-flex items-center gap-1 text-caption text-ink', className)}>
      {icon}
      <span>{meta.word}</span>
      {timeText !== null ? <Separator /> : null}
      {timeText}
    </span>
  );
  if (exactTime === undefined) return body;
  // Focusable so the exact time is reachable by keyboard, not only by hover.
  return (
    <Tooltip content={exactTime}>
      <span tabIndex={0} className="rounded-tag">
        {body}
      </span>
    </Tooltip>
  );
}
