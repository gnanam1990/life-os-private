import type { ReactNode } from 'react';
import { ArrowSquareOutIcon, CircleDashedIcon, CircleNotchIcon, ClockIcon, InfoIcon, WarningIcon } from '@phosphor-icons/react';
import { cn } from './cn.js';
import { Card, MutedPanel, SealedFrame } from './card.js';
import { Button } from './button.js';
import { Skeleton } from './feedback.js';

// The six card templates of the thread and the canvas (CHAT-UI 1.5). A template owns its slots;
// a card type fills slots and never adds chrome. One clear next action per card, no card inside
// a card. Figures arrive as nodes already formatted by <Amount> (code owns numbers).
//
//   T1 SummaryCard  eyebrow, title, one figure, up to 3 meta rows, one action + icon buttons
//   T2 ItemCard     header line, figure, meta row, actions; half width in a 2-up grid
//   T3 BoardCard    title + "Open board", a compact body, footer counts written by code
//   T4 SealedCard   a fixed component inside SealedFrame: decide, approval, recovery key, lock
//   T5 StatusCard   icon + one sentence + one action (not set up, consent, error, preparing)
//   T6 FormCard     section heading, fields, primary action (sticky on a phone)

export type CardTemplateName = 'summary' | 'item' | 'board' | 'sealed' | 'status' | 'form';

export interface MetaRow {
  label: string;
  value: ReactNode;
}

/** "Updated since this message" and the archived/revoked reason line share this slot. */
export function CardCaption({ kind, children }: { kind: 'stale' | 'gone'; children: ReactNode }) {
  return (
    <p className="mt-3 flex items-center gap-1 text-caption text-ink-3">
      {kind === 'stale' ? <ClockIcon aria-hidden="true" className="size-4" /> : <InfoIcon aria-hidden="true" className="size-4" />}
      {children}
    </p>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="mb-1 text-small text-ink-2">{children}</p>;
}

function MetaList({ rows }: { rows: readonly MetaRow[] }) {
  if (rows.length === 0) return null;
  return (
    <dl className="mt-3 flex flex-col gap-1.5">
      {rows.slice(0, 3).map((row) => (
        <div key={row.label} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-small">
          <dt className="text-ink-2">{row.label}</dt>
          <dd className="min-w-0 text-right text-ink">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Footer({ action, icons }: { action?: ReactNode | undefined; icons?: ReactNode | undefined }) {
  if (action === undefined && icons === undefined) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
      <div className="flex min-w-0 flex-wrap items-center gap-2">{action}</div>
      {icons !== undefined ? <div className="flex items-center gap-1">{icons}</div> : null}
    </div>
  );
}

export interface SummaryCardProps {
  eyebrow?: ReactNode | undefined;
  title: ReactNode;
  /** One <Amount size="figure"> with its <ValueLabel> beside it. */
  figure?: ReactNode | undefined;
  meta?: readonly MetaRow[] | undefined;
  action?: ReactNode | undefined;
  icons?: ReactNode | undefined;
  caption?: ReactNode | undefined;
  className?: string | undefined;
}

export function SummaryCard({ eyebrow, title, figure, meta = [], action, icons, caption, className }: SummaryCardProps) {
  return (
    <Card as="article" size="standard" data-template="summary" className={cn('min-w-0', className)}>
      {eyebrow !== undefined ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <h3 className="text-card-title text-ink">{title}</h3>
      {figure !== undefined ? <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">{figure}</div> : null}
      <MetaList rows={meta} />
      {caption}
      <Footer action={action} icons={icons} />
    </Card>
  );
}

export interface ItemCardProps {
  header: ReactNode;
  figure?: ReactNode | undefined;
  meta?: ReactNode | undefined;
  actions?: ReactNode | undefined;
  icons?: ReactNode | undefined;
  caption?: ReactNode | undefined;
  className?: string | undefined;
}

export function ItemCard({ header, figure, meta, actions, icons, caption, className }: ItemCardProps) {
  return (
    <Card as="article" size="compact" data-template="item" className={cn('flex min-w-0 flex-col', className)}>
      <h3 className="truncate text-small text-ink-2">{header}</h3>
      {figure !== undefined ? <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">{figure}</div> : null}
      {meta !== undefined ? <p className="mt-2 text-small text-ink-2">{meta}</p> : null}
      {caption}
      <div className="mt-auto">
        <Footer action={actions} icons={icons} />
      </div>
    </Card>
  );
}

export interface BoardCardProps {
  title: ReactNode;
  onOpenBoard?: (() => void) | undefined;
  /** Footer counts written by code, e.g. "3 offers, 1 incomplete". */
  counts?: ReactNode | undefined;
  children: ReactNode;
  caption?: ReactNode | undefined;
  className?: string | undefined;
}

export function BoardCard({ title, onOpenBoard, counts, children, caption, className }: BoardCardProps) {
  return (
    <Card as="article" size="wide" data-template="board" className={cn('min-w-0', className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-card-title text-ink">{title}</h3>
        {onOpenBoard !== undefined ? (
          <Button size="sm" onClick={onOpenBoard} icon={<ArrowSquareOutIcon aria-hidden="true" />}>
            Open board
          </Button>
        ) : null}
      </div>
      <div className="min-w-0">{children}</div>
      {caption}
      {counts !== undefined ? <p className="mt-4 border-t border-line pt-3 text-small text-ink-2 figures">{counts}</p> : null}
    </Card>
  );
}

export function SealedCard({ sealLabel, children, className }: { sealLabel: string; children: ReactNode; className?: string | undefined }) {
  return (
    <SealedFrame as="article" data-template="sealed" sealLabel={sealLabel} className={cn('min-w-0', className)}>
      {children}
    </SealedFrame>
  );
}

export type StatusKind = 'info' | 'not_set_up' | 'error' | 'preparing';

const STATUS_ICON = { info: InfoIcon, not_set_up: CircleDashedIcon, error: WarningIcon, preparing: CircleNotchIcon } as const;
const STATUS_ICON_CLASS: Record<StatusKind, string> = {
  info: 'text-ink-2',
  not_set_up: 'text-pink',
  error: 'text-danger',
  preparing: 'animate-spin text-ink-2 [animation-duration:1.6s] motion-reduce:animate-none',
};

export interface StatusCardProps {
  kind: StatusKind;
  sentence: ReactNode;
  /** Extra lines such as "Sends: … Does not send: … Cap: …". */
  detail?: ReactNode | undefined;
  action?: ReactNode | undefined;
  className?: string | undefined;
}

/** A muted panel, never an error colour for "not set up". Errors are announced at once. */
export function StatusCard({ kind, sentence, detail, action, className }: StatusCardProps) {
  const Icon = STATUS_ICON[kind];
  return (
    <MutedPanel data-template="status" role={kind === 'error' ? 'alert' : kind === 'preparing' ? 'status' : undefined} className={cn('flex min-w-0 flex-col gap-3', className)}>
      <p className="flex items-start gap-2 text-body text-ink">
        <Icon aria-hidden="true" className={cn('mt-1 size-4 shrink-0', STATUS_ICON_CLASS[kind])} />
        <span className="min-w-0">{sentence}</span>
      </p>
      {detail !== undefined ? <div className="pl-6 text-small text-ink-2">{detail}</div> : null}
      {action !== undefined ? <div className="flex flex-wrap gap-3 pl-6">{action}</div> : null}
    </MutedPanel>
  );
}

export function FormCard({ heading, children, className }: { heading: ReactNode; children: ReactNode; className?: string | undefined }) {
  return (
    <Card as="article" size="standard" data-template="form" className={cn('min-w-0', className)}>
      <h3 className="mb-4 text-card-title text-ink">{heading}</h3>
      {children}
    </Card>
  );
}

/** A still block in the card's own shape while its record loads. */
export function CardSkeleton({ template }: { template: CardTemplateName }) {
  const body =
    template === 'status' ? (
      <MutedPanel className="flex flex-col gap-3">
        <Skeleton className="w-3/4" />
        <Skeleton className="h-9 w-32 rounded-pill" />
      </MutedPanel>
    ) : (
      <Card className={cn('flex flex-col gap-3', template === 'sealed' && 'm-2')}>
        <Skeleton className="w-24" />
        <Skeleton className="h-5 w-2/3" />
        {template === 'board' || template === 'form' ? <Skeleton className="h-32 w-full rounded-input" /> : <Skeleton className="h-8 w-40" />}
        <Skeleton className="w-1/2" />
      </Card>
    );
  return (
    <div role="status" aria-live="polite" data-template-skeleton={template}>
      <span className="sr-only">Loading</span>
      {body}
    </div>
  );
}

/** "Could not load this card." with one way forward; the rest of the message stays. */
export function CardFailed({ onRetry, detail }: { onRetry: () => void; detail?: string | undefined }) {
  return (
    <MutedPanel role="alert" className="flex flex-col items-start gap-3">
      <p className="flex items-start gap-2 text-body text-ink">
        <WarningIcon aria-hidden="true" className="mt-1 size-4 shrink-0 text-danger" />
        <span>
          Could not load this card.
          {detail !== undefined ? <span className="block text-small text-ink-2">{detail}</span> : null}
        </span>
      </p>
      <Button size="sm" onClick={onRetry}>
        Try again
      </Button>
    </MutedPanel>
  );
}
