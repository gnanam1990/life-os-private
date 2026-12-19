import { Component, useMemo, type ReactNode } from 'react';
import { Renderer, type ActionEvent } from '@openuidev/react-lang';
import { DataClientContext, library } from '@lifeos/openui-lib';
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

export function OpenUiBlock({ part }: { part: OpenUiPart }) {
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
  return (
    <BoardCard title="Compare offers" onOpenBoard={ctx.threadId !== null ? () => ctx.openBoard('compare') : undefined}>
      <RenderGuard fallback={<StandardTag reason={lookup(FALLBACK_REASONS, 'render_failed')} />}>
        <CaseData payload={payload} transport={ctx.transport} reload={ctx.casePayload?.reload ?? (() => {})}>
          <div data-density="thread" className="max-h-96 overflow-hidden">
            <Renderer library={library} response={program} onAction={onAction} />
          </div>
        </CaseData>
      </RenderGuard>
    </BoardCard>
  );
}

// The generated components load their figures from the stored case, never from the program.
function CaseData({ payload, transport, reload, children }: { payload: CasePayload; transport: Transport; reload: () => void; children: ReactNode }) {
  const client = useMemo(() => caseDataClient(payload, transport, reload), [payload, transport, reload]);
  return <DataClientContext.Provider value={client}>{children}</DataClientContext.Provider>;
}
