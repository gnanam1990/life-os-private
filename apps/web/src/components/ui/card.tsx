import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { LockSimpleIcon } from '@phosphor-icons/react';
import { cn } from './cn.js';

// Surfaces. Three only:
//   Card        white card, hairline, card shadow. Never put a Card in a Card;
//               group inside a card with a MutedPanel or a hairline.
//   MutedPanel  flat grey panel for notes ("Not sent", "Sends: ...").
//   SealedFrame the signature ring. ONLY for surfaces the model can never
//               touch: Decide confirmation, Approval card, recovery key, lock
//               card. "If it is sealed, code wrote it and it will not change."

type DivProps = HTMLAttributes<HTMLDivElement>;

/** Card sizes (tokens.css `.lo-card`): compact, standard (max 560px), wide; inside the canvas every card is flat. */
export type CardSize = 'compact' | 'standard' | 'wide';

export const Card = forwardRef<HTMLDivElement, DivProps & { as?: 'div' | 'section' | 'article' | 'li'; size?: CardSize | undefined }>(
  function Card({ className, as: Tag = 'div', size, ...props }, ref) {
    const Comp = Tag as 'div';
    return (
      <Comp
        ref={ref}
        data-size={size}
        className={cn('lo-card rounded-card border border-line bg-card p-4 text-ink shadow-card md:p-6', className)}
        {...props}
      />
    );
  },
);

export function CardHeader({
  title,
  context,
  actions,
  level = 2,
  className,
}: {
  title: ReactNode;
  /** Quiet second part beside the title ("Budget", a count, a date). */
  context?: ReactNode;
  actions?: ReactNode;
  level?: 2 | 3;
  className?: string;
}) {
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <div className={cn('mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2', className)}>
      <Heading className="text-card-title text-ink">
        {title}
        {context !== undefined ? <span className="ml-2 font-normal text-ink-3">{context}</span> : null}
      </Heading>
      {actions !== undefined ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function CardFooter({ className, ...props }: DivProps) {
  return (
    <div
      className={cn('mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4', className)}
      {...props}
    />
  );
}

export const MutedPanel = forwardRef<HTMLDivElement, DivProps>(function MutedPanel({ className, ...props }, ref) {
  return <div ref={ref} className={cn('rounded-panel bg-muted p-4 text-ink md:p-5', className)} {...props} />;
});

export interface SealedFrameProps extends DivProps {
  /** Short line naming what is sealed; shown with a lock icon at the top. */
  sealLabel?: string | undefined;
  as?: 'div' | 'section' | 'article' | undefined;
}

/** The sealed frame: 6.5px ring + hairline + long soft shadow. Inner radius 13. */
export const SealedFrame = forwardRef<HTMLDivElement, SealedFrameProps>(function SealedFrame(
  { className, sealLabel, children, as: Tag = 'section', ...props },
  ref,
) {
  const Comp = Tag as 'section';
  return (
    <Comp
      ref={ref}
      data-sealed=""
      className={cn('m-2 rounded-input bg-card p-4 text-ink shadow-sealed md:p-6', className)}
      {...props}
    >
      {sealLabel !== undefined ? (
        <p className="mb-3 flex items-center gap-1 text-caption text-ink-2">
          <LockSimpleIcon aria-hidden="true" className="size-4" />
          {sealLabel}
        </p>
      ) : null}
      {children}
    </Comp>
  );
});
