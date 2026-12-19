import { Component, type ReactNode } from 'react';
import type { Action, OutboundCall, Workspace } from '@lifeos/contracts';
import { CardFailed, CardSkeleton, type CardTemplateName } from '../../components/ui/card-templates.js';
import { StatusCard } from '../../components/ui/card-templates.js';
import { Button } from '../../components/ui/button.js';
import type { CaseTab } from '../../router.js';
import { useThreadContext } from '../thread-context.js';
import type { CasePayload } from '../../views/case/case-data.js';
import { lookup, LINES } from '../copy.js';
import type { CardPart } from '../types.js';
import { useCaseRecord, useRouteRecord, type RecordState } from './use-record.js';
import {
  CaseSummary,
  CompareBoard,
  DecisionRecord,
  EnvelopeSummary,
  GenericBoard,
  OfferItem,
  OpinionsBoard,
  PlanImpactBoard,
  QuoteSummary,
  WatchSummary,
} from './case-cards.js';
import {
  CaptureCard,
  ConsentCard,
  EntryForm,
  GoneCard,
  NotSetUpCard,
  ReceiptSummary,
  SealedApproval,
  SealedDecide,
  SealedRecovery,
  UnsupportedCard,
  WorkspaceSummary,
} from './special-cards.js';

// The card registry (CHAT-UI 1.5 and 2): a card part names a template, a card type and a record
// ref. This file picks the component, loads the record by id and handles the shared states:
// loading (a skeleton in the card's shape), failed ("Could not load this card." + Try again)
// and gone (archived or revoked: the reason, no figures).

function Frame<T>({ template, state, children }: { template: CardTemplateName; state: RecordState<T>; children: (record: T, payload: CasePayload | null) => ReactNode }) {
  if (state.state === 'loading') return <CardSkeleton template={template} />;
  if (state.state === 'error') return <CardFailed onRetry={state.reload} detail={state.message} />;
  if (state.state === 'gone') return <GoneCard reason={state.reason} />;
  return <>{children(state.record, state.payload)}</>;
}

/** Any card whose record is on the thread's case. */
function CaseCard({ part, pick, children }: { part: CardPart; pick: (p: CasePayload) => unknown; children: (payload: CasePayload) => ReactNode }) {
  const state = useCaseRecord((p) => (pick(p) === null || pick(p) === undefined ? null : p));
  return (
    <Frame template={part.template} state={state}>
      {(payload) => children(payload)}
    </Frame>
  );
}

function ActionCard({ part }: { part: CardPart }) {
  const state = useRouteRecord<Action>(`/v1/actions/${part.ref.id}`, (d) => (typeof d === 'object' && d !== null && 'id' in d ? (d as Action) : null));
  return <Frame template="sealed" state={state}>{(action) => <SealedApproval action={action} />}</Frame>;
}

function CallCard({ part }: { part: CardPart }) {
  const state = useRouteRecord<OutboundCall>('/v1/receipts', (d) => (Array.isArray(d) ? (d as OutboundCall[]).find((c) => c.id === part.ref.id) : null));
  return <Frame template="summary" state={state}>{(call) => <ReceiptSummary part={part} call={call} />}</Frame>;
}

function WorkspaceCard({ part }: { part: CardPart }) {
  const state = useRouteRecord<Workspace>('/v1/workspaces', (d) => (Array.isArray(d) ? (d as Workspace[]).find((w) => w.id === part.ref.id) : null));
  return <Frame template="summary" state={state}>{(ws) => <WorkspaceSummary workspace={ws} />}</Frame>;
}

function boardFor(part: CardPart): 'compare' | 'plan' | 'opinions' | null {
  if (part.cardType === 'compare' || part.ref.kind === 'offer') return 'compare';
  if (part.cardType === 'plan_impact' || part.ref.kind === 'envelope' || part.ref.kind === 'scenario') return 'plan';
  if (part.cardType === 'opinions' || part.ref.kind === 'opinion') return 'opinions';
  return null;
}

/** A card (or board section) that throws while rendering shows "Could not load this card."
 * with Try again, and the rest of the page stays. */
export class CardBoundary extends Component<{ children: ReactNode }, { failed: boolean; attempt: number }> {
  override state = { failed: false, attempt: 0 };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  override render(): ReactNode {
    if (this.state.failed) return <CardFailed onRetry={() => this.setState((s) => ({ failed: false, attempt: s.attempt + 1 }))} />;
    return <div key={this.state.attempt}>{this.props.children}</div>;
  }
}

export function CardView({ part }: { part: CardPart }) {
  return (
    <CardBoundary>
      <CardBody part={part} />
    </CardBoundary>
  );
}

const FORM_KINDS: Readonly<Record<string, 'quote' | 'envelope' | 'trip' | 'watch'>> = {
  quote_form: 'quote',
  quote_entry: 'quote',
  envelope_form: 'envelope',
  envelope_entry: 'envelope',
  trip_component_form: 'trip',
  trip_entry: 'trip',
  watch_definition: 'watch',
};

/** A card whose full form lives on a board tab: one sentence and the button that opens it. */
function BoardStatus({ sentence, tab }: { sentence: string; tab: CaseTab }) {
  const { openBoard } = useThreadContext();
  return <StatusCard kind="info" sentence={sentence} action={<Button size="sm" onClick={() => openBoard(tab)}>Open board</Button>} />;
}

/** A document read before the conversation has a case: its fields show once the case opens. */
function CaptureOrHint({ part }: { part: CardPart }) {
  const { casePayload } = useThreadContext();
  if (casePayload === null) return <StatusCard kind="info" sentence="The document was read. Open a case from this file to check its fields." />;
  return <CaseCard part={part} pick={(p) => p.case}>{(payload) => <CaptureCard payload={payload} documentId={part.ref.id} />}</CaseCard>;
}

function CardBody({ part }: { part: CardPart }) {
  const { template, ref, cardType } = part;

  if (template === 'sealed') {
    if (cardType === 'approval') return <ActionCard part={part} />;
    if (cardType === 'recovery_key' || cardType === 'lock') return <SealedRecovery kind={cardType} />;
    return (
      <CaseCard part={part} pick={(p) => p.case}>
        {(payload) => <SealedDecide payload={payload} />}
      </CaseCard>
    );
  }

  if (template === 'status') {
    if (cardType === 'lookup_consent' || cardType === 'consent_lookup') {
      return (
        <CaseCard part={part} pick={(p) => p.case}>
          {(payload) => <ConsentCard payload={payload} />}
        </CaseCard>
      );
    }
    if (cardType === 'repair_shops_consent' || cardType === 'watch_consent') return <BoardStatus sentence={lookup(LINES, cardType === 'watch_consent' ? 'watch_needs_consent' : 'repair_shops_need_consent')} tab="compare" />;
    if (cardType === 'not_set_up') return <NotSetUpCard />;
    if (cardType === 'preparing_view') return <StatusCard kind="preparing" sentence={lookup(LINES, 'preparing_view')} />;
    return <StatusCard kind="info" sentence={lookup(LINES, cardType)} />;
  }

  if (template === 'form') {
    if (cardType === 'outcome_form') return <BoardStatus sentence={lookup(LINES, 'outcome_entry')} tab="outcome" />;
    if (cardType === 'draft_form') return <UnsupportedCard part={part} />;
    if (cardType === 'capture') return <CaptureOrHint part={part} />;
    const kind = FORM_KINDS[cardType] ?? null;
    return (
      <CaseCard part={part} pick={(p) => p.case}>
        {(payload) =>
          kind === null ? <CaptureCard payload={payload} documentId={ref.kind === 'document_reading' || ref.kind === 'source' ? ref.id : null} /> : <EntryForm part={part} payload={payload} kind={kind} />
        }
      </CaseCard>
    );
  }

  if (template === 'board') {
    const board = boardFor(part);
    return (
      <CaseCard part={part} pick={(p) => p.case}>
        {(payload) =>
          board === 'compare' ? (
            <CompareBoard part={part} payload={payload} />
          ) : board === 'plan' ? (
            <PlanImpactBoard part={part} payload={payload} />
          ) : board === 'opinions' ? (
            <OpinionsBoard part={part} payload={payload} />
          ) : (
            <GenericBoard part={part} />
          )
        }
      </CaseCard>
    );
  }

  // summary and item templates, by the kind of record they show
  switch (ref.kind) {
    case 'case':
      return <CaseCard part={part} pick={(p) => p.case}>{(payload) => <CaseSummary part={part} payload={payload} />}</CaseCard>;
    case 'offer':
      return <CaseCard part={part} pick={(p) => p.offers.find((o) => o.id === ref.id)}>{(payload) => <OfferItem part={part} payload={payload} offerId={ref.id} />}</CaseCard>;
    case 'quote':
      return <CaseCard part={part} pick={(p) => p.quote}>{(payload) => <QuoteSummary part={part} payload={payload} />}</CaseCard>;
    case 'envelope':
      return <CaseCard part={part} pick={(p) => p.envelope}>{(payload) => <EnvelopeSummary part={part} payload={payload} />}</CaseCard>;
    case 'decision':
      return <CaseCard part={part} pick={(p) => p.decision}>{(payload) => <DecisionRecord part={part} payload={payload} />}</CaseCard>;
    case 'watch':
      return <CaseCard part={part} pick={(p) => p.watches.find((w) => w.id === ref.id)}>{(payload) => <WatchSummary part={part} payload={payload} watchId={ref.id} />}</CaseCard>;
    case 'outbound_call':
      return <CallCard part={part} />;
    case 'workspace':
      return <WorkspaceCard part={part} />;
    case 'action':
      return <ActionCard part={part} />;
    case 'document_reading':
    case 'source':
      return <CaseCard part={part} pick={(p) => p.case}>{(payload) => <CaptureCard payload={payload} documentId={ref.id} />}</CaseCard>;
    default:
      return <UnsupportedCard part={part} />;
  }
}

/** Width in the thread: items sit two-up when the column is wide enough, all else is full width. */
export function isHalfWidth(part: CardPart): boolean {
  return part.template === 'item';
}
