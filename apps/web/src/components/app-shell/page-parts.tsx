import type { ReactNode } from 'react';
import { CircleDashedIcon, LockSimpleIcon, WifiSlashIcon } from '@phosphor-icons/react';
import { cn } from '../ui/cn.js';

// PageHeader: the one h1 per screen, in the two-tone pattern ("Today" in ink,
// "Friday 19 December" in ink-3), with actions on the same baseline. On a
// phone the actions move under the title. It replaces every greeting.

export interface PageHeaderProps {
  title: string;
  /** Grey second part: a date, a workspace or a count. */
  context?: ReactNode | undefined;
  /** One short line under the title, e.g. what a log is. */
  description?: ReactNode | undefined;
  /** Buttons; put the primary first. */
  actions?: ReactNode | undefined;
  className?: string | undefined;
  /** Heading element. Screens keep h1; only the gallery specimen uses h3. */
  as?: 'h1' | 'h3' | undefined;
}

export function PageHeader({ title, context, description, actions, className, as: Heading = 'h1' }: PageHeaderProps) {
  return (
    <header className={cn('mb-6 flex flex-col gap-4 md:mb-8 md:flex-row md:items-end md:justify-between', className)}>
      <div className="flex min-w-0 flex-col gap-2">
        <Heading className="text-title-sm text-ink md:text-title">
          {title}
          {context !== undefined ? <span className="text-ink-3"> {context}</span> : null}
        </Heading>
        {description !== undefined ? <p className="max-w-prose text-body text-ink-2">{description}</p> : null}
      </div>
      {actions !== undefined ? (
        <div className="flex flex-col gap-3 md:flex-row-reverse md:items-center [&>*]:w-full md:[&>*]:w-auto">
          {actions}
        </div>
      ) : null}
    </header>
  );
}

/** A titled group of content on a page; 12 under the heading, 32 between sections. */
export function Section({
  title,
  context,
  actions,
  children,
  className,
  as: Heading = 'h2',
}: {
  title: string;
  context?: ReactNode | undefined;
  actions?: ReactNode | undefined;
  children: ReactNode;
  className?: string | undefined;
  /** Heading element; h2 on a screen, deeper inside a card or the gallery. */
  as?: 'h2' | 'h3' | 'h4' | undefined;
}) {
  return (
    <section className={cn('mb-6 md:mb-8', className)}>
      <div className="mb-3 flex items-center justify-between gap-4">
        <Heading className="text-section text-ink">
          {title}
          {context !== undefined ? <span className="ml-2 text-ink-3">{context}</span> : null}
        </Heading>
        {actions}
      </div>
      {children}
    </section>
  );
}

export type BannerKind = 'locked' | 'offline' | 'not-set-up';

const BANNER_ICON = { locked: LockSimpleIcon, offline: WifiSlashIcon, 'not-set-up': CircleDashedIcon } as const;

/**
 * One full-width strip under the top bar; only one shows at a time, in the
 * order locked, offline, not set up. Locked is the only inverted strip.
 */
export function Banner({ kind, children, action }: { kind: BannerKind; children: ReactNode; action?: ReactNode }) {
  const Icon = BANNER_ICON[kind];
  return (
    <div
      role="status"
      className={cn(
        'flex min-h-10 items-center gap-2 px-4 py-2 text-small md:px-6 xl:px-8',
        kind === 'locked' ? 'bg-banner text-banner-ink' : 'border-b border-line bg-muted text-ink',
      )}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0 flex-1">{children}</span>
      {action}
    </div>
  );
}
