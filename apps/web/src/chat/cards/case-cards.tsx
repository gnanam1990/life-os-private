import { useState, type ReactNode } from 'react';
import { ArrowSquareOutIcon } from '@phosphor-icons/react';
import { CaseStateChip } from './case-state.js';
import { OWNER_ENTERED_SOURCE, type Offer } from '@lifeos/contracts';
import { Amount } from '../../components/ui/amount.js';
import { Button } from '../../components/ui/button.js';
import { Chip } from '../../components/ui/chip.js';
import { Masked } from '../../components/ui/masked.js';
import { ValueLabel } from '../../components/ui/value-label.js';
import { BudgetEnvelope, type EnvelopeRow } from '../../components/ui/budget-envelope.js';
import { BoardCard, CardCaption, ItemCard, SummaryCard, type MetaRow } from '../../components/ui/card-templates.js';
import { apiPatch, describeFailure, withRevision } from '../../api.js';
import { BudgetMissingNote } from '../../features/first-case/plan-impact.js';
import { budgetMissing, CALCULATED_TEMPLATES, engineInputFor, optionWord, type CasePayload } from '../../views/case/case-data.js';
import { opinionsFor, scenariosFor } from '../../views/case/judgement-tabs.js';
import { NOTHING_TO_CHALLENGE_TAG } from '../../features/first-case/opinions.js';
import { lookup, CARD_TYPES } from '../copy.js';
import { exactTime, relativeTime, shortDate, typedDay } from '../format.js';
import { useThreadContext } from '../thread-context.js';
import type { CardPart } from '../types.js';
import { CardMenu } from './card-menu.js';
import { isStale } from './use-record.js';
import { caseTitle } from '@lifeos/core';

// Cards whose records live on the thread's case. Each receives the loaded record and the case
// payload; figures go through <Amount> and names through <Masked>.

export { CASE_STATE } from './case-state.js';
export { CaseStateChip };

const plain = (s: string) => s.replace(/_/g, ' ');

export function StaleCaption({ part, record }: { part: CardPart; record: unknown }) {
  return isStale(part.revisionAtPost, record) ? <CardCaption kind="stale">Updated since this message</CardCaption> : null;
}

function OpenBoardButton({ tab }: { tab?: Parameters<ReturnType<typeof useThreadContext>['openBoard']>[0] }) {
  const { openBoard, threadId } = useThreadContext();
  if (threadId === null) return null;
  return (
    <Button size="sm" onClick={() => openBoard(tab)} icon={<ArrowSquareOutIcon aria-hidden="true" />}>
      Open board
    </Button>
  );
}

export function CaseSummary({ part, payload }: { part: CardPart; payload: CasePayload }) {
  const c = payload.case;
  const meta: MetaRow[] = [
    { label: 'State', value: <CaseStateChip state={c.state} /> },
    { label: 'Kind', value: optionWord(c.template) },
    { label: 'Offers', value: <span className="figures">{payload.offers.length}</span> },
  ];
  return (
    <SummaryCard
      eyebrow={payload.workspaceName ?? lookup(CARD_TYPES, part.cardType)}
      title={<Masked>{caseTitle(c.objective)}</Masked>}
      figure={
        payload.envelope !== null ? (
          <>
            <span className="text-small text-ink-2">Budget</span>
            <Amount value={payload.envelope.amount} size="figure" />
            <ValueLabel label="owner_entered" />
          </>
        ) : undefined
      }
      meta={meta}
      caption={<StaleCaption part={part} record={c} />}
      action={<OpenBoardButton />}
      icons={<CardMenu part={part} label="this case" />}
    />
  );
}

export function QuoteSummary({ part, payload }: { part: CardPart; payload: CasePayload }) {
  const q = payload.quote;
  if (q === null) return null;
  return (
    <SummaryCard
      eyebrow={lookup(CARD_TYPES, part.cardType)}
      title="Repair quote"
      figure={
        <>
          <Amount value={q.amount} size="figure" />
          <ValueLabel label="owner_entered" />
        </>
      }
      meta={[
        { label: 'Valid until', value: typedDay(q.validUntil) },
        ...(q.includes.length > 0 ? [{ label: 'Includes', value: <Masked>{q.includes.join(', ')}</Masked> }] : []),
      ]}
      caption={<StaleCaption part={part} record={q} />}
      action={<OpenBoardButton tab="plan" />}
      icons={<CardMenu part={part} label="the quote" />}
    />
  );
}

export function EnvelopeSummary({ part, payload }: { part: CardPart; payload: CasePayload }) {
  const e = payload.envelope;
  if (e === null) return null;
  return (
    <SummaryCard
      eyebrow={lookup(CARD_TYPES, part.cardType)}
      title="Money available"
      figure={
        <>
          <Amount value={e.amount} size="figure" />
          <ValueLabel label="owner_entered" />
        </>
      }
      meta={[{ label: 'Tight below', value: <Amount value={e.tightMargin} size="small" /> }]}
      caption={<StaleCaption part={part} record={e} />}
      action={<OpenBoardButton tab="plan" />}
      icons={<CardMenu part={part} label="the budget" />}
    />
  );
}

export function DecisionRecord({ part, payload }: { part: CardPart; payload: CasePayload }) {
  const d = payload.decision;
  if (d === null) return null;
  return (
    <SummaryCard
      eyebrow={lookup(CARD_TYPES, part.cardType)}
      title={
        <>
          You chose {optionWord(d.choice)}
        </>
      }
      meta={[
        { label: 'Reason', value: <Masked>{d.reason}</Masked> },
        { label: 'Check in', value: shortDate(d.checkInDate) },
        { label: 'Outcome', value: d.outcome === null ? 'Not recorded' : <Masked>{d.outcome}</Masked> },
      ]}
      caption={<StaleCaption part={part} record={d} />}
      action={<OpenBoardButton tab={d.outcome === null ? 'outcome' : 'decide'} />}
      icons={<CardMenu part={part} label="the decision" />}
    />
  );
}

export function WatchSummary({ part, payload, watchId }: { part: CardPart; payload: CasePayload; watchId: string }) {
  const w = payload.watches.find((x) => x.id === watchId);
  if (w === undefined) return null;
  return (
    <SummaryCard
      eyebrow={lookup(CARD_TYPES, part.cardType)}
      title={<Masked>{w.subject.modelNumber}</Masked>}
      figure={
        <>
          <span className="text-small text-ink-2">Target</span>
          <Amount value={w.target} size="figure" />
          <ValueLabel label="owner_entered" />
        </>
      }
      meta={[
        { label: 'State', value: plain(w.state) },
        { label: 'Checks', value: `Every ${w.everyHours} h, up to ${w.limits.callsPerDay} a day` },
        { label: 'Last checked', value: w.lastCheckedAt === null ? 'Not yet' : relativeTime(w.lastCheckedAt) },
      ]}
      caption={<StaleCaption part={part} record={w} />}
      action={<OpenBoardButton tab="compare" />}
      icons={<CardMenu part={part} label="the watch" />}
    />
  );
}

function OfferFigure({ offer }: { offer: Offer }) {
  const price = offer.price;
  return (
    <>
      {price.value !== null ? <Amount value={price.value} size="figure" /> : <span className="text-figure text-ink-2">Missing</span>}
      <ValueLabel
        label={price.label}
        {...(price.observedAt !== undefined ? { time: relativeTime(price.observedAt), exactTime: exactTime(price.observedAt), dateTime: price.observedAt } : {})}
      />
    </>
  );
}

export function OfferItem({ part, payload, offerId }: { part: CardPart; payload: CasePayload; offerId: string }) {
  const { transport, casePayload } = useThreadContext();
  const [note, setNote] = useState<string | null>(null);
  const offer = payload.offers.find((o) => o.id === offerId);
  if (offer === undefined) return null;
  const toggleExcluded = (): void => {
    void apiPatch(transport, withRevision(`/v1/cases/${payload.case.id}/offers/${offer.id}`, offer.revision), { excluded: !offer.excluded }).then((res) => {
      if (res.ok) casePayload?.reload();
      else setNote(describeFailure(res));
    });
  };
  const enteredByOwner = offer.sourceEndpoint === OWNER_ENTERED_SOURCE;
  const rating = offer.rating !== null ? `${offer.rating.toFixed(1)} rating${offer.reviewCount !== null ? `, ${offer.reviewCount} reviews` : ''}` : 'No rating';
  const provenance = enteredByOwner ? `Entered ${relativeTime(offer.fetchedAt)}` : `${rating} · fetched ${relativeTime(offer.fetchedAt)}`;
  return (
    <ItemCard
      header={
        <>
          <Masked>{offer.seller}</Masked> · {plain(offer.condition)}
          {offer.match === 'possible' ? ' · possible variant' : ''}
        </>
      }
      figure={<OfferFigure offer={offer} />}
      meta={provenance}
      caption={
        <>
          {offer.excluded ? <CardCaption kind="gone">Excluded from the comparison</CardCaption> : null}
          <StaleCaption part={part} record={offer} />
          {note !== null ? <p role="alert" className="mt-2 text-small text-ink">{note}</p> : null}
        </>
      }
      actions={
        offer.url !== null ? (
          <Button size="sm" asChild>
            <a href={offer.url} target="_blank" rel="noopener noreferrer">
              Open listing
            </a>
          </Button>
        ) : (
          <span className="text-small text-ink-2">Entered by you, no link</span>
        )
      }
      icons={
        <CardMenu
          part={part}
          label="this offer"
          items={[{ label: offer.excluded ? 'Include in the comparison' : 'Exclude from the comparison', onSelect: toggleExcluded }]}
        />
      }
    />
  );
}

// ---------- T3 boards in thread density: compact bodies, full board in the canvas ----------

function offerCounts(offers: readonly Offer[]): string {
  const incomplete = offers.filter((o) => [o.price, o.delivery, o.installation].some((m) => m.value === null)).length;
  return `${offers.length} offer${offers.length === 1 ? '' : 's'}, ${incomplete} incomplete`;
}

export function CompareBoard({ part, payload }: { part: CardPart; payload: CasePayload }) {
  const { openBoard } = useThreadContext();
  const offers = payload.offers.filter((o) => !o.excluded);
  const shown = [...offers].sort((a, b) => (a.price.value?.amountMinor ?? Number.MAX_SAFE_INTEGER) - (b.price.value?.amountMinor ?? Number.MAX_SAFE_INTEGER)).slice(0, 3);
  return (
    <BoardCard title={lookup(CARD_TYPES, part.cardType)} onOpenBoard={() => openBoard('compare')} counts={payload.offers.length > 0 ? offerCounts(payload.offers) : undefined} caption={<StaleCaption part={part} record={payload.case} />}>
      {shown.length === 0 ? (
        <p className="text-body text-ink-2">No offers yet. Look up prices or enter one by hand in the board.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {shown.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
              <span className="min-w-0 truncate text-body text-ink">
                <Masked>{o.seller}</Masked>
                <span className="text-ink-3"> · {plain(o.condition)}</span>
              </span>
              <span className="flex items-center gap-3">
                {o.price.value !== null ? <Amount value={o.price.value} /> : <span className="text-body text-ink-2">Missing</span>}
                <ValueLabel label={o.price.label} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {offers.length > shown.length ? <p className="mt-3 text-small text-ink-2">Show all {offers.length} in the board.</p> : null}
    </BoardCard>
  );
}

export function PlanImpactBoard({ part, payload }: { part: CardPart; payload: CasePayload }) {
  const { openBoard } = useThreadContext();
  if (!CALCULATED_TEMPLATES.has(payload.case.template)) {
    return (
      <BoardCard title={lookup(CARD_TYPES, part.cardType)} onOpenBoard={() => openBoard('plan')}>
        <p className="text-body text-ink-2">No calculation is implemented for {plain(payload.case.template)} cases yet. The figures you entered are stored.</p>
      </BoardCard>
    );
  }
  // Computed here, in the page, from stored inputs (@lifeos/core). No model call.
  const scenarios = scenariosFor(payload, engineInputFor(payload)).filter((s) => s.removedComponentIds.length === 0);
  const missingBudget = budgetMissing(payload);
  const rows: EnvelopeRow[] = scenarios.map((s) => ({ id: s.optionId, name: optionWord(s.optionId), remaining: s.remaining, state: s.state }));
  return (
    <BoardCard
      title={lookup(CARD_TYPES, part.cardType)}
      onOpenBoard={() => openBoard('plan')}
      counts={`${rows.length} option${rows.length === 1 ? '' : 's'} on one scale. Move the price in the board.`}
      caption={<StaleCaption part={part} record={payload.case} />}
    >
      {missingBudget && rows.length > 0 ? <BudgetMissingNote /> : null}
      {rows.length === 0 ? <p className="text-body text-ink-2">Add the budget and the figures to see the effect.</p> : <BudgetEnvelope rows={rows} label="Remaining after each option" />}
    </BoardCard>
  );
}

const STANCE_WORDS: Record<string, string> = { repair: 'Repair', replace: 'Replace', wait: 'Wait', question: 'Question', insufficient_history: 'Needs more history' };

export function OpinionsBoard({ part, payload }: { part: CardPart; payload: CasePayload }) {
  const { openBoard } = useThreadContext();
  if (!CALCULATED_TEMPLATES.has(payload.case.template)) {
    return (
      <BoardCard title={lookup(CARD_TYPES, part.cardType)} onOpenBoard={() => openBoard('opinions')}>
        <p className="text-body text-ink-2">No opinions are computed for {plain(payload.case.template)} cases yet.</p>
      </BoardCard>
    );
  }
  const o = opinionsFor(payload);
  const columns: [string, typeof o.mirror][] = [
    ['Mirror', o.mirror],
    ['Advisor', o.advisor],
    ['Challenger', o.challenger],
  ];
  return (
    <BoardCard title={lookup(CARD_TYPES, part.cardType)} onOpenBoard={() => openBoard('opinions')} caption={<StaleCaption part={part} record={payload.case} />}>
      <ul className="flex flex-col divide-y divide-line">
        {columns.map(([name, op]) => (
          <li key={name} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
            <span className="flex items-center gap-2">
              <span className="text-card-title text-ink">{name}</span>
              <Chip>{op.status === 'no_history' ? 'Needs more history' : op.status === 'clear' ? NOTHING_TO_CHALLENGE_TAG : op.stance !== undefined ? STANCE_WORDS[op.stance] : 'Not enough evidence'}</Chip>
            </span>
            {op.reasons !== undefined && op.reasons[0] !== undefined ? <span className="text-small text-ink-2">{plain(op.reasons[0])}</span> : null}
          </li>
        ))}
      </ul>
    </BoardCard>
  );
}

export function GenericBoard({ part, children }: { part: CardPart; children?: ReactNode }) {
  const { openBoard } = useThreadContext();
  return (
    <BoardCard title={lookup(CARD_TYPES, part.cardType)} onOpenBoard={() => openBoard()}>
      {children ?? <p className="text-body text-ink-2">The full board is in the canvas.</p>}
    </BoardCard>
  );
}
