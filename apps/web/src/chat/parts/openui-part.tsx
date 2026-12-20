import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Renderer, type ActionEvent } from '@openuidev/react-lang';
import { DataClientContext, library, MaskContext } from '@lifeos/openui-lib';
import { usePrivateDisplay } from '../../private-display.js';
import type { Transport } from '../../transport.js';
import { caseDataClient } from './case-data-client.js';
import { filterStatements, validateProgram } from '@lifeos/openui-lib/server';
import { BoardCard, CardSkeleton } from '../../components/ui/card-templates.js';
import { StandardNote } from '../../components/ui/standard-note.js';
import { FALLBACK_REASONS, lookup } from '../copy.js';
import { useOptionalThreadContext } from '../thread-context.js';
import type { OpenUiPart } from '../types.js';
import { CompareBoard } from '../cards/case-cards.js';
import { boardIds, type CasePayload } from '../../views/case/case-data.js';

// A generated block (CHAT-UI 3.5): a program from the existing screen pipeline, re-validated
// here with the same validator, rendered in a T3 board. Anything that fails, or a fallback
// reason, shows the Standard view with its tag and reason line. The screen is never blank.

class RenderGuard extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  override render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function StandardTag({ reason }: { reason: string }) {
  return <StandardNote reason={reason} className="mb-3" />;
}

/** The newest time any record of the case was written: the case, its quote, budget, offers, parts. */
export function latestCaseChange(payload: CasePayload): string | null {
  const records: unknown[] = [payload.case, payload.quote, payload.envelope, payload.decision, ...payload.offers, ...payload.tripComponents];
  let latest: string | null = null;
  for (const record of records) {
    if (typeof record !== 'object' || record === null) continue;
    for (const key of ['updatedAt', 'createdAt'] as const) {
      const at = (record as Record<string, unknown>)[key];
      if (typeof at === 'string' && (latest === null || at > latest)) latest = at;
    }
  }
  return latest;
}

/**
 * `postedAt` is when the message holding this block was written. A generated board fixes its
 * stance lines when it is made; once a figure is saved after that, the block says so and points
 * at the board, which always computes from the stored figures.
 */
export function OpenUiBlock({ part, postedAt }: { part: OpenUiPart; postedAt?: string | undefined }) {
  const ctx = useOptionalThreadContext();
  const payload = ctx?.casePayload?.state === 'ready' ? ctx.casePayload.data : null;
  if (ctx?.casePayload?.state === 'loading') return <CardSkeleton template="board" />;

  const standard = (reason: string) => {
    const standardPart = { id: part.id, kind: 'card' as const, template: 'board' as const, cardType: 'compare', ref: { kind: 'case' as const, id: part.caseId } };
    return payload !== null ? (
      <div>
        <StandardTag reason={reason} />
        <CompareBoard part={standardPart} payload={payload} />
      </div>
    ) : (
      <BoardCard title="Compare offers">
        <StandardTag reason={reason} />
      </BoardCard>
    );
  };

  // The five action names only (TDD 6.1); each opens the fixed view that owns it.
  const onAction = (event: ActionEvent): void => {
    if (ctx === null || ctx.threadId === null) return;
    if (event.type === 'decide') ctx.openBoard('decide');
    else if (event.type === 'open_evidence') {
      const offer = payload?.offers.find((o) => o.id === event.params?.['offerId'] || o.id === event.params?.['sourceId']);
      // An owner-entered quote may have no link (D-offer-url-optional): nothing to open.
      if (offer !== undefined && offer.url !== null) window.open(offer.url, '_blank', 'noopener,noreferrer');
    } else if (event.type === 'mark_opinion_not_useful') ctx.openBoard('opinions');
    else if (event.type === 'refresh_lookup' || event.type === 'exclude_offer') ctx.openBoard('compare');
  };

  if (part.fallback !== undefined) return standard(lookup(FALLBACK_REASONS, part.fallback));
  const program = filterStatements(part.program ?? '');
  const allowed = payload !== null ? boardIds(payload) : new Set<string>();
  const verdict = validateProgram(program, allowed, {});
  // Each reason is the real one: the case did not load, or the program failed the same check here.
  if (payload === null || ctx === null) return standard(lookup(FALLBACK_REASONS, 'case_unavailable'));
  if (!verdict.ok) return standard(lookup(FALLBACK_REASONS, 'invalid_here'));
  const changed = latestCaseChange(payload);
  const outdated = postedAt !== undefined && changed !== null && changed > postedAt;
  return (
    <BoardCard title="Compare offers" onOpenBoard={ctx.threadId !== null ? () => ctx.openBoard('compare') : undefined}>
      {outdated ? (
        <p role="note" className="m-0 mb-3 text-small text-ink-2">
          Made before your latest figures; Open board shows the current opinions.
        </p>
      ) : null}
      <RenderGuard fallback={<StandardTag reason={lookup(FALLBACK_REASONS, 'render_failed')} />}>
        <CaseData payload={payload} transport={ctx.transport} reload={ctx.casePayload?.reload ?? (() => {})}>
          <ThreadClip>
            <Renderer library={library} response={program} onAction={onAction} />
          </ThreadClip>
        </CaseData>
      </RenderGuard>
    </BoardCard>
  );
}

// In the thread a generated block keeps to 384px; when it runs longer its foot fades out, so the cut
// reads as "more on the board" (the card's Open board) rather than a broken edge.
const CLIP_FADE = 'linear-gradient(to bottom, black calc(100% - 48px), transparent 100%)';

function ThreadClip({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [clipped, setClipped] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (el === null || typeof ResizeObserver === 'undefined') return;
    const measure = (): void => setClipped(el.scrollHeight > el.clientHeight + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (el.firstElementChild !== null) observer.observe(el.firstElementChild);
    measure();
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      data-density="thread"
      data-clipped={clipped ? '' : undefined}
      className="max-h-96 overflow-hidden"
      style={clipped ? { maskImage: CLIP_FADE, WebkitMaskImage: CLIP_FADE } : undefined}
    >
      <div>{children}</div>
    </div>
  );
}

// The generated components load their figures from the stored case, never from the program.
function CaseData({ payload, transport, reload, children }: { payload: CasePayload; transport: Transport; reload: () => void; children: ReactNode }) {
  const client = useMemo(() => caseDataClient(payload, transport, reload), [payload, transport, reload]);
  // The library's cards mask amounts and names with the page's private display (04-UIUX-SPEC 12).
  const hidden = usePrivateDisplay();
  return (
    <MaskContext.Provider value={hidden}>
      <DataClientContext.Provider value={client}>{children}</DataClientContext.Provider>
    </MaskContext.Provider>
  );
}
