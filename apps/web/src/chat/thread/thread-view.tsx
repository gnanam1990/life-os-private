import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownIcon } from '@phosphor-icons/react';
import type { Message, Workspace } from '@lifeos/contracts';
import { Button } from '../../components/ui/button.js';
import { routeHref } from '../../router.js';
import { StatusCard } from '../../components/ui/card-templates.js';
import type { Transport } from '../../transport.js';
import { Composer, type ComposerHandle } from '../composer/composer.js';
import { filesFromTransfer } from '../composer/paste-files.js';
import type { UseThread } from '../data/use-thread.js';
import { runningReply } from '../data/thread-state.js';
import { dayKey } from '../sidebar/group-threads.js';
import { deviceTimeZone, longDate } from '../format.js';
import { takeFirstMessage } from '../handoff.js';
import { ERRORS, lookup } from '../copy.js';
import { AppMessage, OwnerMessage, PendingMessage } from './messages.js';
import { ThreadSkeleton } from './thread-skeleton.js';
import { useCardBodyReady } from '../cards/card-view.js';
import { ownerTextOf, ReplyTextContext } from '../reply-text.js';
import { useStickToBottom } from './use-stick-to-bottom.js';
import { useArrivals } from '../../motion/use-arrivals.js';

// The thread column: older-messages button, messages with date dividers, the pending owner
// bubbles, "Jump to latest", and the composer docked at the bottom.

export interface ThreadViewProps {
  transport: Transport;
  thread: UseThread;
  workspace: Workspace | null;
  disabledReason: string | null;
}

function DateDivider({ iso }: { iso: string }) {
  return (
    <div role="separator" aria-label={longDate(iso)} className="flex justify-center pt-4">
      <span className="text-caption text-ink-3">{longDate(iso)}</span>
    </div>
  );
}

/**
 * Each browser or profile keeps its own vault, so a conversation link opened elsewhere reaches a
 * vault that does not hold it: say so and offer a new conversation (retrying cannot help).
 */
export function ThreadLoadError({ code, onRetry }: { code: string; onRetry: () => void }) {
  const missing = code === 'NOT_FOUND';
  return (
    <div className="mx-auto w-full max-w-180 p-6">
      <StatusCard
        kind="error"
        sentence={
          missing
            ? 'This conversation is not in the vault this window has open. It may have been archived, or it was started in another browser or profile, which keeps its own vault.'
            : lookup(ERRORS, code)
        }
        action={
          missing ? (
            <Button size="sm" asChild>
              <a href={routeHref({ name: 'new' })}>Start a new conversation</a>
            </Button>
          ) : (
            <Button size="sm" onClick={onRetry}>
              Try again
            </Button>
          )
        }
      />
    </div>
  );
}

export function ThreadView({ transport, thread, workspace, disabledReason }: ThreadViewProps) {
  const { data, load, running } = thread;
  const composer = useRef<ComposerHandle | null>(null);
  const [sends, setSends] = useState(0);
  const [olderBusy, setOlderBusy] = useState(false);
  const threadId = data.thread?.id ?? null;
  const last = data.messages[data.messages.length - 1];
  const contentKey = `${data.messages.length}:${last?.parts.length ?? 0}:${last?.status ?? ''}:${data.pending.length}`;
  const { containerRef, showJumpToLatest, scrollToBottom, onScroll } = useStickToBottom({ sessionId: threadId, contentKey, ownerSendCount: sends, hasContent: data.messages.length > 0 });
  const reply = runningReply(data.messages);
  const tz = useMemo(deviceTimeZone, []);
  // threadId is null until the conversation has loaded, so what loads first never counts as arriving.
  const arrived = useArrivals(data.messages.map((m) => m.id), threadId);
  const latestAppId = [...data.messages].reverse().find((m) => m.role === 'app')?.id;
  const cardsReady = useCardBodyReady();
  const hasCards = data.messages.some((m) => m.parts.some((p) => p.kind === 'card'));

  // A choice is the owner speaking too: its message scrolls into view like a typed one.
  const choose = (messageId: string, index: number): Promise<string | null> => {
    setSends((n) => n + 1);
    return thread.choose(messageId, index);
  };

  const send = async (input: { text: string; attachments: readonly { sourceId: string; mime: string }[] }): Promise<boolean> => {
    setSends((n) => n + 1);
    return thread.send(input);
  };

  // A new conversation hands over its first message once the thread has loaded.
  useEffect(() => {
    if (load.state !== 'ready' || threadId === null) return;
    const first = takeFirstMessage(threadId);
    if (first !== null) void send(first);
  }, [load.state, threadId]);

  if (load.state === 'loading' && data.thread === null) return <ThreadSkeleton />;
  // Cards paint at their full height on the first frame: the thread waits for the card registry.
  if (hasCards && !cardsReady) return <ThreadSkeleton />;
  if (load.state === 'error' && data.thread === null) {
    return <ThreadLoadError code={load.code} onRetry={thread.reload} />;
  }

  const rows: readonly Message[] = data.messages;
  return (
    <div
      className="relative flex min-h-0 flex-1 animate-fade-in flex-col"
      onDragOver={(e) => {
        if (Array.from(e.dataTransfer.types).includes('Files')) e.preventDefault();
      }}
      onDrop={(e) => {
        const files = filesFromTransfer(e.dataTransfer);
        if (files.length > 0) {
          e.preventDefault();
          composer.current?.attach(files);
        }
      }}
    >
      <div ref={containerRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]" tabIndex={-1}>
        <div className="mx-auto flex w-full max-w-180 flex-col gap-6 px-4 pt-6 pb-8 md:px-6">
          {data.hasMore ? (
            <Button
              size="sm"
              className="self-center"
              disabled={olderBusy}
              onClick={() => {
                setOlderBusy(true);
                void thread.loadOlder().finally(() => setOlderBusy(false));
              }}
            >
              Show earlier messages
            </Button>
          ) : null}
          {rows.length === 0 && data.pending.length === 0 ? <p className="text-body text-ink-2">No messages yet. Describe a decision, or add an invoice.</p> : null}
          {rows.map((m, i) => {
            const prev = rows[i - 1];
            const newDay = prev === undefined || dayKey(prev.createdAt, tz) !== dayKey(m.createdAt, tz);
            return (
              <Fragment key={m.id}>
                {newDay ? <DateDivider iso={m.createdAt} /> : null}
                {m.role === 'owner' ? (
                  <OwnerMessage message={m} />
                ) : (
                  // A reply that arrives while the conversation is open rises in; what was there on open shows at once.
                  <ReplyTextContext.Provider value={ownerTextOf(rows, m.replyTo)}>
                    <div className={arrived(m.id) ? 'animate-rise-in' : undefined}>
                      <AppMessage message={m} allowModelText={true} latest={m.id === latestAppId} animateParts={arrived(m.id) || m.status === 'running' || m.status === 'pending'} onChoose={choose} onRetry={thread.retryPart} />
                    </div>
                  </ReplyTextContext.Provider>
                )}
              </Fragment>
            );
          })}
          {data.pending.map((p) => (
            <PendingMessage key={p.localId} pending={p} onResend={(rid) => void thread.resend(rid)} />
          ))}
        </div>
      </div>
      <div className="relative mx-auto w-full max-w-180 px-4 pb-4 md:px-6 pb-safe">
        {showJumpToLatest ? (
          <button
            type="button"
            onClick={() => scrollToBottom()}
            className="absolute -top-12 left-1/2 flex h-9 -translate-x-1/2 animate-fade-in items-center gap-2 rounded-pill border border-line bg-card px-3 text-small text-ink shadow-float transition-colors duration-(--lo-dur-2) hover:bg-raised motion-reduce:animate-none"
          >
            <ArrowDownIcon aria-hidden="true" className="size-4" />
            Jump to latest
          </button>
        ) : null}
        <Composer
          ref={composer}
          transport={transport}
          workspace={workspace}
          disabledReason={disabledReason ?? (data.thread?.archivedAt != null ? 'This conversation is archived. Restore it from the sidebar to send.' : null)}
          running={running}
          onSend={send}
          onStop={reply !== null ? () => void thread.stop(reply.id) : undefined}
        />
      </div>
    </div>
  );
}
