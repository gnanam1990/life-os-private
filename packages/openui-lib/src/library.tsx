import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { z } from 'zod/v4';
import { defineComponent, createLibrary, defineAction } from '@openuidev/react-lang';
import type { ComponentRenderProps } from '@openuidev/lang-core';
import {
  BudgetEnvelopeProps,
  DecisionBarProps,
  EvidenceChipProps,
  OfferCardProps,
  OpenQuestionProps,
  OpinionColumnsProps,
  OpinionProps,
  RepairShopCardProps,
  ScreenProps,
  TimelineProps,
  TripCostCardProps,
  TripMapProps,
  WatchCardProps,
} from './schemas.js';
import { moneyText, type DataClient } from './data-client.js';
import { kitButton, ui } from './ui.js';

export const DataClientContext = createContext<DataClient | null>(null);

/**
 * Private display (04-UIUX-SPEC 12), set by the host page. With it on, every amount and every
 * name a card shows is a fixed-width block with the hidden text "Hidden"; the real text is not
 * rendered. No component takes a prop for it, so a generated program cannot switch it off.
 */
export const MaskContext = createContext(false);

export function MaskBlock() {
  return (
    <span data-masked="" className="inline-flex items-center align-middle">
      <span aria-hidden="true" className="inline-block h-[1em] w-16 rounded-tag bg-mask" />
      <span className="sr-only">Hidden</span>
    </span>
  );
}

/** An amount, or its mask while private display is on. */
export function MoneyFigure({ value }: { value: { amountMinor: number; currency: string } }) {
  return useContext(MaskContext) ? <MaskBlock /> : <>{moneyText(value)}</>;
}

/** A name the owner gave or a counterparty, or its mask while private display is on. */
export function MaskedName({ children }: { children: string }) {
  return useContext(MaskContext) ? <MaskBlock /> : <>{children}</>;
}

function useDataClient(): DataClient {
  const client = useContext(DataClientContext);
  if (client === null) throw new Error('DataClient missing from context');
  return client;
}

type LoadState<T> = { state: 'loading' } | { state: 'error' } | { state: 'loaded'; value: T };

function useLoaded<T>(load: (client: DataClient) => Promise<T>): LoadState<T> & { retry: () => void } {
  const client = useDataClient();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<LoadState<T>>({ state: 'loading' });
  useEffect(() => {
    let cancelled = false;
    setResult({ state: 'loading' });
    load(client)
      .then((value) => {
        if (!cancelled) setResult({ state: 'loaded', value });
      })
      .catch(() => {
        if (!cancelled) setResult({ state: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [client, attempt]);
  return { ...result, retry: () => setAttempt((a) => a + 1) };
}

function LoadFailed({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className={ui.alert}>
      <span>Could not load this card.</span>
      <button type="button" {...kitButton} className={ui.button} onClick={retry}>
        Try again
      </button>
    </div>
  );
}

function Loading() {
  return <div aria-hidden="true" data-loading="" className={ui.skeleton} />;
}

type In<P> = ComponentRenderProps<P, ReactNode>;

function nodes(input: In<unknown>, values: unknown[]): ReactNode {
  return values.map((v, i) => (
    <div key={i} className="min-w-0">
      {input.renderNode(v)}
    </div>
  ));
}

const Screen = defineComponent({
  name: 'Screen',
  props: ScreenProps,
  description: 'The page frame: heading, label legend and the ordered blocks of the screen.',
  component: (input: In<{ title: string; blocks: unknown[] }>) => (
    <main aria-label={input.props.title} data-generated="" className={ui.screen}>
      <h1 className={ui.screenTitle}>{input.props.title}</h1>
      <div className={ui.stack}>{nodes(input, input.props.blocks)}</div>
    </main>
  ),
});

const OpinionColumns = defineComponent({
  name: 'OpinionColumns',
  props: OpinionColumnsProps,
  description: 'Three fixed columns headed Mirror, Advisor and Challenger, one column on a phone.',
  component: (input: In<{ mirror: unknown; advisor: unknown; challenger: unknown }>) => (
    <section aria-label="Opinions" className={ui.columns}>
      {(['mirror', 'advisor', 'challenger'] as const).map((col) => (
        <div key={col} aria-label={col} className="flex min-w-0 flex-col gap-2 [&>article]:flex-1">
          <h2 className="m-0 text-small font-medium text-ink-2">{col[0]?.toUpperCase() + col.slice(1)}</h2>
          {input.renderNode(input.props[col])}
        </div>
      ))}
    </section>
  ),
});

// The tag text of each stance (UIUX spec, Opinions). The raw word stays in data-stance.
const STANCE_WORDS: Readonly<Record<string, string>> = {
  repair: 'Repair',
  replace: 'Replace',
  buy: 'Buy now',
  wait: 'Wait',
  watch: 'Watch the price',
  question: 'Question',
  abstain: 'Not enough evidence',
  insufficient_history: 'I need more comparable decisions',
};

const Opinion = defineComponent({
  name: 'Opinion',
  props: OpinionProps,
  description: 'One opinion: its stance, at most three short reason labels, and the evidence it rests on.',
  component: (input: In<{ stance: string; reasons: string[]; evidenceIds: string[] }>) => (
    <article data-stance={input.props.stance} data-size="compact" className={ui.tile}>
      <p className={ui.tileTitle}>
        {STANCE_WORDS[input.props.stance] ?? input.props.stance.replace(/_/g, ' ')}
      </p>
      <ul className={ui.list}>
        {input.props.reasons.map((reason) => (
          <li key={reason} className={ui.row}>
            {reason}
          </li>
        ))}
      </ul>
    </article>
  ),
});

// The label word of each evidence kind (every value shows its label). The raw kind stays in data-kind.
const KIND_WORDS: Readonly<Record<string, string>> = {
  observed: 'Observed',
  owner_entered: 'Owner-entered',
  estimated: 'Estimated',
  missing: 'Missing',
  stale: 'Stale',
};

const EvidenceChip = defineComponent({
  name: 'EvidenceChip',
  props: EvidenceChipProps,
  description: 'A chip for one evidence record, always showing its stored label.',
  component: (input: In<{ sourceId: string; label: string; kind: string }>) => {
    const loaded = useLoaded((c) => c.evidence(input.props.sourceId));
    if (loaded.state === 'loading') return <Loading />;
    if (loaded.state === 'error') return <LoadFailed retry={loaded.retry} />;
    if (loaded.value === null) return <span className={ui.tag}>{input.props.label}</span>;
    return (
      <button
        type="button"
        {...kitButton}
        data-evidence-id={input.props.sourceId}
        data-kind={loaded.value.kind}
        className="inline-flex h-7 items-center gap-1 rounded-chip bg-chip px-3 text-small text-ink transition-colors duration-(--lo-dur-2) hover:bg-raised"
      >
        <span className="text-ink-2">{KIND_WORDS[loaded.value.kind] ?? loaded.value.kind}:</span> {input.props.label}
      </button>
    );
  },
});

const DecisionBar = defineComponent({
  name: 'DecisionBar',
  props: DecisionBarProps,
  description: 'The decide control for a case: one button per still-valid option.',
  component: (input: In<{ caseId: string; optionIds: string[] }>) => {
    const loaded = useLoaded((c) => c.caseOptions(input.props.caseId));
    if (loaded.state === 'loading') return <Loading />;
    if (loaded.state === 'error') return <LoadFailed retry={loaded.retry} />;
    return (
      <div role="group" aria-label="Decide" className={ui.actions}>
        {loaded.value
          .filter((o) => input.props.optionIds.includes(o.id))
          .map((o) => (
            <button
              key={o.id}
              type="button"
              {...kitButton}
              className={ui.button}
              disabled={!o.valid}
              title={o.invalidReason}
            >
              {o.label}
            </button>
          ))}
      </div>
    );
  },
});

const Timeline = defineComponent({
  name: 'Timeline',
  props: TimelineProps,
  description: 'The dated events of a case.',
  component: (input: In<{ caseId: string }>) => {
    const loaded = useLoaded((c) => c.timelineEvents(input.props.caseId));
    if (loaded.state === 'loading') return <Loading />;
    if (loaded.state === 'error') return <LoadFailed retry={loaded.retry} />;
    if (loaded.value.length === 0) return <p className={ui.meta}>Nothing has happened yet.</p>;
    return (
      <ol className={ui.list}>
        {loaded.value.map((e) => (
          <li key={e.id} data-evidence-id={e.evidenceId} className={ui.row}>
            <span>{e.label}</span>
            <span className="text-ink-2">{e.date}</span>
          </li>
        ))}
      </ol>
    );
  },
});

const OpenQuestion = defineComponent({
  name: 'OpenQuestion',
  props: OpenQuestionProps,
  description: 'An unverified concern, always phrased as a question.',
  component: (input: In<{ label: string; evidenceIds: string[] }>) => (
    <p
      data-evidence-ids={input.props.evidenceIds.join(',')}
      className="m-0 rounded-input bg-muted px-4 py-3 text-small text-ink"
    >
      {input.props.label}
    </p>
  ),
});

// The state word of each scenario (UIUX spec, Plan impact). The raw value stays in data-state.
const STATE_WORDS: Readonly<Record<string, string>> = {
  fits: 'Fits',
  fits_tight: 'Fits, tight',
  shortfall: 'Shortfall',
  incomplete: 'Incomplete',
  stale: 'Stale',
};

const BudgetEnvelope = defineComponent({
  name: 'BudgetEnvelope',
  props: BudgetEnvelopeProps,
  description: 'One bar per protected scenario of the case, with its state word.',
  component: (input: In<{ caseId: string }>) => {
    const loaded = useLoaded((c) => c.scenarios(input.props.caseId));
    if (loaded.state === 'loading') return <Loading />;
    if (loaded.state === 'error') return <LoadFailed retry={loaded.retry} />;
    return (
      <ul aria-label="Budget envelope" className={ui.list}>
        {loaded.value.map((s) => (
          <li key={s.id} data-state={s.state} className={ui.row}>
            <span>{s.label}</span>
            <span className="text-ink-2">
              {STATE_WORDS[s.state] ?? s.state.replace(/_/g, ' ')}
              {s.withdrawnReason !== undefined ? ` (${s.withdrawnReason})` : ''}
            </span>
          </li>
        ))}
      </ul>
    );
  },
});

const OfferCard = defineComponent({
  name: 'OfferCard',
  props: OfferCardProps,
  description: 'One ranked offer: price, store, condition and when it was observed.',
  component: (input: In<{ offerId: string }>) => {
    const loaded = useLoaded((c) => c.offer(input.props.offerId));
    if (loaded.state === 'loading') return <Loading />;
    if (loaded.state === 'error') return <LoadFailed retry={loaded.retry} />;
    if (loaded.value === null) return <span className={ui.tag}>Incomplete</span>;
    const o = loaded.value;
    return (
      <article
        data-offer-id={input.props.offerId}
        data-excluded={o.excluded}
        data-size="compact"
        className={ui.tile}
      >
        <div className="flex min-w-0 items-baseline justify-between gap-3">
          <p className="m-0 min-w-0 truncate text-small text-ink-2">
            <MaskedName>{o.store}</MaskedName>, {o.condition}
          </p>
          {/* A known price shows even when the offer is incomplete (delivery missing). */}
          {o.currency === '' ? null : (
            <p className={ui.figure}><MoneyFigure value={{ amountMinor: o.amountMinor, currency: o.currency }} /></p>
          )}
        </div>
        <p className={ui.meta}>{o.source}</p>
        {o.incomplete || o.excluded || o.possibleVariantMatch ? (
          <div className={ui.actions}>
            {o.incomplete ? <span className={ui.tag}>Incomplete. Not ranked.</span> : null}
            {o.excluded ? <span className={ui.tag}>Excluded</span> : null}
            {o.possibleVariantMatch ? <span className={ui.tag}>Different variant</span> : null}
          </div>
        ) : null}
      </article>
    );
  },
});

const RepairShopCard = defineComponent({
  name: 'RepairShopCard',
  props: RepairShopCardProps,
  description: 'One repair shop: name, rating, review count, distance. A rating is not a quote.',
  component: (input: In<{ shopId: string }>) => {
    const loaded = useLoaded((c) => c.repairShop(input.props.shopId));
    if (loaded.state === 'loading') return <Loading />;
    if (loaded.state === 'error') return <LoadFailed retry={loaded.retry} />;
    if (loaded.value === null) return <span className={ui.tag}>Incomplete</span>;
    return (
      <article data-shop-id={input.props.shopId} data-size="compact" className={ui.tile}>
        <p className={ui.tileTitle}>{loaded.value.name}</p>
        <small className={ui.meta}>A rating is not a quote.</small>
      </article>
    );
  },
});

const TripCostCard = defineComponent({
  name: 'TripCostCard',
  props: TripCostCardProps,
  description: 'The components of a trip, each marked Locked or Optional.',
  component: (input: In<{ caseId: string }>) => {
    const loaded = useLoaded((c) => c.tripComponents(input.props.caseId));
    if (loaded.state === 'loading') return <Loading />;
    if (loaded.state === 'error') return <LoadFailed retry={loaded.retry} />;
    return (
      <ul aria-label="Trip cost" className={ui.list}>
        {loaded.value.map((t) => (
          <li key={t.id} className={ui.row}>
            <span>{t.label}</span>
            <span className="text-ink-2">{t.locked ? 'Locked' : 'Optional'}</span>
          </li>
        ))}
      </ul>
    );
  },
});

const TripMap = defineComponent({
  name: 'TripMap',
  props: TripMapProps,
  description: 'The route and repair shops. Tile loading is opt-in: loading the map sends tile coordinates.',
  component: (input: In<{ caseId: string }>) => {
    const [consented, setConsented] = useState(false);
    if (!consented) {
      return (
        <div data-size="compact" className={ui.tile}>
          <p className={ui.meta}>Loading the map sends tile coordinates.</p>
          <div className={ui.actions}>
            <button type="button" {...kitButton} className={ui.button} onClick={() => setConsented(true)}>
              Load map
            </button>
          </div>
        </div>
      );
    }
    return (
      <div
        data-trip-map={input.props.caseId}
        aria-label="Map"
        className="h-64 w-full rounded-input border border-line bg-muted"
      />
    );
  },
});

const WatchCard = defineComponent({
  name: 'WatchCard',
  props: WatchCardProps,
  description: 'A price watch and its real observations.',
  component: (input: In<{ watchId: string }>) => {
    const loaded = useLoaded((c) => c.watch(input.props.watchId));
    if (loaded.state === 'loading') return <Loading />;
    if (loaded.state === 'error') return <LoadFailed retry={loaded.retry} />;
    if (loaded.value === null) return <span className={ui.tag}>Incomplete</span>;
    const w = loaded.value;
    return (
      <article
        data-watch-id={input.props.watchId}
        data-state={w.state}
        data-size="compact"
        className={ui.tile}
      >
        <p className={ui.tileTitle}>{w.subject}</p>
        <p className={ui.meta}>Tracking since {w.trackingSince}</p>
      </article>
    );
  },
});

const idParam = z.string().min(1);

export const decide = defineAction({
  name: 'decide',
  description: 'Open the fixed Decide screen with an option preselected. Records nothing itself.',
  params: z.object({ caseId: idParam, optionId: idParam }),
});

export const openEvidence = defineAction({
  name: 'open_evidence',
  description: 'Open the source of one evidence record.',
  params: z.object({ sourceId: idParam }),
});

export const markOpinionNotUseful = defineAction({
  name: 'mark_opinion_not_useful',
  description: 'Dim an opinion and record that the owner found it not useful.',
  params: z.object({ caseId: idParam, column: z.enum(['mirror', 'advisor', 'challenger']) }),
});

export const refreshLookup = defineAction({
  name: 'refresh_lookup',
  description: 'Ask for a fresh lookup of an offer or watch.',
  params: z.object({ offerId: idParam.optional(), watchId: idParam.optional() }),
});

export const excludeOffer = defineAction({
  name: 'exclude_offer',
  description: 'Exclude or re-include an offer.',
  params: z.object({ offerId: idParam, excluded: z.boolean() }),
});

export const library = createLibrary({
  root: 'Screen',
  components: [
    Screen,
    OpinionColumns,
    Opinion,
    EvidenceChip,
    DecisionBar,
    Timeline,
    OpenQuestion,
    BudgetEnvelope,
    OfferCard,
    RepairShopCard,
    TripCostCard,
    TripMap,
    WatchCard,
  ],
  actions: [decide, openEvidence, markOpinionNotUseful, refreshLookup, excludeOffer],
  componentGroups: [
    {
      name: 'core',
      components: [
        'Screen',
        'OpinionColumns',
        'Opinion',
        'EvidenceChip',
        'DecisionBar',
        'Timeline',
        'OpenQuestion',
      ],
    },
    {
      name: 'repair_or_replace',
      components: ['BudgetEnvelope', 'OfferCard', 'RepairShopCard', 'TripCostCard', 'TripMap', 'WatchCard'],
    },
  ],
});
