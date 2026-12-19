import type { ReactNode } from 'react';
import { CircleDashedIcon, CircleNotchIcon, WarningIcon } from '@phosphor-icons/react';
import { cn } from './cn.js';
import { Button } from './button.js';

// Empty, error, not-set-up, loading and checking states (DIRECTION 9).
// They live INSIDE the card that owns them, keep its frame and height, and are
// left-aligned. No illustration, no icon tile, no "get started" checklist.

export interface EmptyStateProps {
  /** One sentence from the spec, e.g. "No open decisions. Add one." */
  title: string;
  /** Optional supporting line in ink-2. */
  detail?: ReactNode | undefined;
  /** Exactly one action, or none. */
  action?: ReactNode | undefined;
  className?: string | undefined;
}

export function EmptyState({ title, detail, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-start gap-1 py-2', className)}>
      <p className="text-body text-ink">{title}</p>
      {detail !== undefined ? <p className="max-w-prose text-small text-ink-2">{detail}</p> : null}
      {action !== undefined ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export interface ErrorStateProps {
  /** Say what happened, then what to do: "Source timed out. Enter a figure by hand." */
  message: string;
  onRetry?: (() => void) | undefined;
  retryLabel?: string | undefined;
  className?: string | undefined;
}

/** Inline error. Announced at once (role="alert"); the rest of the screen stays. */
export function ErrorState({ message, onRetry, retryLabel = 'Try again', className }: ErrorStateProps) {
  return (
    <div role="alert" className={cn('flex flex-col items-start gap-3 py-2', className)}>
      <p className="flex items-start gap-2 text-body text-ink">
        <WarningIcon aria-hidden="true" className="mt-1 size-4 shrink-0 text-danger" />
        {message}
      </p>
      {onRetry !== undefined ? (
        <Button size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}

export interface NotSetUpProps {
  /** What is missing, e.g. "Price lookup is not set up." */
  message: string;
  /** The way forward: manual entry and a link to Connections. */
  actions: ReactNode;
  className?: string | undefined;
}

/** "Not set up" is a state, never styled as an error. */
export function NotSetUp({ message, actions, className }: NotSetUpProps) {
  return (
    <div className={cn('flex flex-col items-start gap-3 rounded-panel bg-muted p-4', className)}>
      <p className="flex items-start gap-2 text-body text-ink">
        <CircleDashedIcon aria-hidden="true" className="mt-1 size-4 shrink-0 text-pink" />
        {message}
      </p>
      <div className="flex flex-wrap gap-3">{actions}</div>
    </div>
  );
}

/** A still block shaped like the content it stands for. Pulses slowly unless reduced motion. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('h-4 rounded-tag bg-raised animate-skeleton', className)} />;
}

export interface LoadingProps {
  /** Visually hidden announcement, e.g. "Loading your decisions". */
  label: string;
  /** Visible line above the blocks, e.g. "Preparing this view…". */
  visibleLabel?: string | undefined;
  children: ReactNode;
}

/** Wraps skeleton blocks with a polite, visually hidden status. */
export function Loading({ label, visibleLabel, children }: LoadingProps) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-3">
      <span className="sr-only">{label}</span>
      {visibleLabel !== undefined ? (
        <p aria-hidden="true" className="text-small text-ink-2">
          {visibleLabel}
        </p>
      ) : null}
      {children}
    </div>
  );
}

/** "Checking…" in place of a figure while a lookup runs. Reduced motion: the word alone. */
export function Checking({ label = 'Checking…', className }: { label?: string; className?: string }) {
  return (
    <span role="status" className={cn('inline-flex items-center gap-2 text-small text-ink-2', className)}>
      <CircleNotchIcon aria-hidden="true" className="size-4 animate-spin [animation-duration:1s] motion-reduce:hidden" />
      {label}
    </span>
  );
}
