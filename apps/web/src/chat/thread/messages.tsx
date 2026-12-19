import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  ArrowSquareOutIcon,
  CircleNotchIcon,
  CopyIcon,
  FilePdfIcon,
  ImageIcon,
  WarningIcon,
} from '@phosphor-icons/react';
import type { Message } from '@lifeos/contracts';
import { Tooltip } from '../../components/ui/tooltip.js';
import { BrandTile } from '../../components/brand-mark.js';
import { cn } from '../../components/ui/cn.js';
import { CardView } from '../cards/card-view.js';
import { exactTime, timeOfDay } from '../format.js';
import { CodeLine } from '../parts/code-line.js';
import { CardSkeleton } from '../../components/ui/card-templates.js';
import { Lazy, lazyNamed } from '../../lazy-route.js';
import { Choices, ErrorPartView } from '../parts/simple-parts.js';
import { StepRow } from '../parts/step-row.js';
import { useOptionalThreadContext } from '../thread-context.js';
import type { CardPart } from '../types.js';
import type { PendingSend } from '../data/thread-state.js';

// Owner bubbles and app messages (CHAT-UI 1.3): the owner on the right in a raised bubble, the
// app unbubbled on the left with its parts in order, and a quiet footer.

const MAX_ITEMS_IN_THREAD = 3;

// Generated blocks bring the OpenUI renderer; it loads with the first one, behind a board skeleton.
const OpenUiBlock = lazyNamed(() => import('../parts/openui-part.js'), 'OpenUiBlock');

function Attachments({
  items,
}: {
  items: readonly { sourceId: string; mime: string; pages?: number | undefined }[];
}) {
  if (items.length === 0) return null;
  return (
    <ul aria-label="Attachments" className="flex flex-wrap justify-end gap-2">
      {items.map((a) => (
        <li
          key={a.sourceId}
          className="flex size-16 flex-col items-center justify-center gap-1 rounded-tag border border-line bg-card text-ink-2"
        >
          {a.mime === 'application/pdf' ? (
            <FilePdfIcon aria-hidden="true" className="size-6" />
          ) : (
            <ImageIcon aria-hidden="true" className="size-6" />
          )}
          <span className="text-caption">
            {a.mime === 'application/pdf' ? (a.pages !== undefined ? `${a.pages} p` : 'PDF') : 'Photo'}
          </span>
          <span className="sr-only">
            {a.mime === 'application/pdf' ? 'PDF attachment' : 'Photo attachment'}
          </span>
        </li>
      ))}
    </ul>
  );
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  if (typeof navigator === 'undefined' || navigator.clipboard === undefined) return null;
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
      className="inline-flex h-6 items-center gap-1 rounded-chip px-2 text-caption text-ink-3 transition-colors duration-(--lo-dur-2) hover:bg-raised hover:text-ink"
    >
      <CopyIcon aria-hidden="true" className="size-3.5" />
      {done ? 'Copied' : 'Copy'}
    </button>
  );
}

function TimeStamp({ iso }: { iso: string }) {
  return (
    <Tooltip content={exactTime(iso)}>
      <time dateTime={iso} tabIndex={0} className="rounded-chip text-caption text-ink-3">
        {timeOfDay(iso)}
      </time>
    </Tooltip>
  );
}

/**
 * Thread rhythm (D-card-sizes scale): 24px between messages. A sent message's time and Copy show
 * on hover from tablet width up, so there they float in that 24px gap instead of adding to it; on
 * a phone (no hover) they stay in the flow, 4px under the bubble. A pending message's status
 * always takes its own line.
 */
function Bubble({
  text,
  attachments,
  footer,
  dim,
  floatingFooter = false,
}: {
  text: string;
  attachments: readonly { sourceId: string; mime: string; pages?: number | undefined }[];
  footer: ReactNode;
  dim?: boolean;
  floatingFooter?: boolean;
}) {
  return (
    <div className="group relative flex flex-col items-end gap-1">
      <Attachments items={attachments} />
      {text.length > 0 ? (
        <div
          className={cn(
            'max-w-[min(80%,72ch)] rounded-[20px] rounded-br-tag bg-raised px-4 py-3 text-body break-words whitespace-pre-wrap text-ink',
            dim === true && 'text-ink-2',
          )}
        >
          {text}
        </div>
      ) : null}
      <div
        className={cn(
          'flex min-h-6 items-center gap-1',
          floatingFooter && 'md:absolute md:top-full md:right-0 md:min-h-0',
        )}
      >
        {footer}
      </div>
    </div>
  );
}

export function OwnerMessage({ message }: { message: Message }) {
  const text = message.parts.flatMap((p) => (p.kind === 'owner_text' ? [p.text] : [])).join('\n');
  const attachments = message.parts.flatMap((p) =>
    p.kind === 'attachment' ? [{ sourceId: p.sourceId, mime: p.mime, pages: p.pages }] : [],
  );
  return (
    <article aria-label="You" className="flex flex-col">
      <Bubble
        text={text}
        attachments={attachments}
        floatingFooter
        footer={
          <span className="flex items-center gap-1 opacity-100 md:opacity-0 md:transition-opacity md:duration-(--lo-dur-2) md:group-focus-within:opacity-100 md:group-hover:opacity-100">
            <TimeStamp iso={message.createdAt} />
            {text.length > 0 ? <CopyButton text={text} /> : null}
          </span>
        }
      />
    </article>
  );
}

export function PendingMessage({
  pending,
  onResend,
}: {
  pending: PendingSend;
  onResend: (requestId: string) => void;
}) {
  return (
    <article aria-label="You" className="flex animate-rise-in flex-col">
      <Bubble
        text={pending.text}
        attachments={pending.attachments}
        dim={pending.state === 'sending'}
        footer={
          pending.state === 'sending' ? (
            <span role="status" className="text-caption text-ink-3">
              Sending…
            </span>
          ) : (
            <span role="alert" className="flex items-center gap-2 text-caption text-ink">
              <WarningIcon aria-hidden="true" className="size-3.5 text-danger" />
              Not delivered
              <button
                type="button"
                onClick={() => onResend(pending.requestId)}
                className="font-medium underline underline-offset-4"
              >
                Try again
              </button>
            </span>
          )
        }
      />
    </article>
  );
}

export function WorkingLine() {
  return (
    <p role="status" className="flex items-center gap-2 text-body text-ink-2">
      <CircleNotchIcon
        aria-hidden="true"
        className="size-4 animate-spin [animation-duration:1.6s] motion-reduce:hidden"
      />
      Working…
    </p>
  );
}

type Block =
  { kind: 'part'; part: Message['parts'][number] } | { kind: 'items'; parts: CardPart[]; total: number };

/** Groups adjacent item cards into one 2-up grid and keeps at most three in the thread. */
export function blocksOf(parts: Message['parts']): Block[] {
  const blocks: Block[] = [];
  for (const part of parts) {
    const last = blocks[blocks.length - 1];
    if (part.kind === 'card' && part.template === 'item') {
      if (last?.kind === 'items') {
        last.total += 1;
        if (last.parts.length < MAX_ITEMS_IN_THREAD) last.parts.push(part);
      } else blocks.push({ kind: 'items', parts: [part], total: 1 });
      continue;
    }
    blocks.push({ kind: 'part', part });
  }
  return blocks;
}

export interface AppMessageProps {
  message: Message;
  allowModelText: boolean;
  onChoose: (messageId: string, index: number) => Promise<string | null>;
  onRetry: (messageId: string, partId: string) => Promise<string | null>;
  /** Choices are live only on the latest reply. */
  latest: boolean;
  /** Parts rise in as they stream; a reply that was there when the conversation opened shows at once. */
  animateParts?: boolean;
}

export function AppMessage({
  message,
  allowModelText,
  onChoose,
  onRetry,
  latest,
  animateParts = false,
}: AppMessageProps) {
  const ctx = useOptionalThreadContext();
  const stopped = message.status === 'stopped';
  const running = message.status === 'running' || message.status === 'pending';
  const callId = message.parts.flatMap((p) =>
    p.kind === 'step' && p.callId !== undefined ? [p.callId] : [],
  )[0];
  const hasBoard = message.parts.some(
    (p) => (p.kind === 'card' && p.template === 'board') || p.kind === 'openui',
  );

  const render = (part: Message['parts'][number]): ReactNode => {
    switch (part.kind) {
      case 'line':
        return <CodeLine part={part} allowModelText={allowModelText} />;
      case 'step':
        return <StepRow part={part} stopped={stopped} />;
      case 'card':
        return <CardView part={part} />;
      case 'openui':
        return (
          <Lazy fallback={<CardSkeleton template="board" />}>
            <OpenUiBlock part={part} />
          </Lazy>
        );
      case 'choices':
        return (
          <Choices
            part={part}
            disabled={!latest}
            animate={animateParts}
            onChoose={(i) => onChoose(message.id, i)}
          />
        );
      case 'error':
        return <ErrorPartView part={part} onRetry={() => onRetry(message.id, part.partRef ?? part.id)} />;
      default:
        return null;
    }
  };

  return (
    <article aria-label="Life OS" className="flex gap-3">
      {/* The mark marks who is speaking; on a phone the column keeps its full width. */}
      <BrandTile className="mt-1 size-7 rounded-chip max-md:hidden" />
      <div className="@container flex min-w-0 flex-1 flex-col gap-3">
        {message.parts.length === 0 && running ? <WorkingLine /> : null}
        {blocksOf(message.parts).map((block) =>
          block.kind === 'items' ? (
            <div key={block.parts[0]?.id} className="flex flex-col gap-2">
              <div className="grid grid-cols-1 gap-3 @min-[560px]:grid-cols-2">
                {block.parts.map((p, i) => (
                  <div
                    key={p.id}
                    className={cn('min-w-0', animateParts && 'animate-part-in stagger')}
                    style={animateParts ? ({ '--i': i } as CSSProperties) : undefined}
                  >
                    <CardView part={p} />
                  </div>
                ))}
              </div>
              {block.total > block.parts.length && ctx?.threadId != null ? (
                <button
                  type="button"
                  onClick={() => ctx.openBoard('compare')}
                  className="self-start text-small text-ink underline underline-offset-4"
                >
                  Show all {block.total} in the board
                </button>
              ) : null}
            </div>
          ) : (
            <div key={block.part.id} className={cn('min-w-0', animateParts && 'animate-part-in')}>
              {render(block.part)}
            </div>
          ),
        )}
        {running && message.parts.length > 0 ? <WorkingLine /> : null}
        <div className="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1">
          <TimeStamp iso={message.createdAt} />
          {stopped ? <span className="text-caption text-ink-3">Stopped</span> : null}
          {callId !== undefined && ctx !== null ? (
            <button
              type="button"
              onClick={() => ctx.openReceipt(callId)}
              className="text-caption text-ink-2 underline-offset-4 hover:underline"
            >
              Receipt
            </button>
          ) : null}
          {hasBoard && ctx !== null && ctx.threadId !== null ? (
            <button
              type="button"
              onClick={() => ctx.openBoard()}
              className="inline-flex items-center gap-1 text-caption text-ink-2 underline-offset-4 hover:underline"
            >
              Open board
              <ArrowSquareOutIcon aria-hidden="true" className="size-3.5" />
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
