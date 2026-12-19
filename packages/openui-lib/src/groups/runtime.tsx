import { createLibrary } from '@openuidev/react-lang';
import {
  decide,
  excludeOffer,
  library as baseLibrary,
  markOpinionNotUseful,
  openEvidence,
  refreshLookup,
} from '../library.js';
import { TemplateOpinion } from './components/core.js';
import { AssetCard, DowntimeCard, FitCheck } from './components/repair.js';
import { CostTimeline, OfficialLink, RenewalCard } from './components/renewal.js';
import { FollowUpDraft, LedgerMatch, OpenAmount } from './components/recover.js';
import { ItineraryBoard, RefundTerms } from './components/book.js';
import { BusyBlocks, ConflictCard } from './components/conflict.js';
import { CashScenario, Contradictions, DiffSummary, ThesisCard } from './components/judgement.js';

export const CORE_COMPONENTS = [
  'Screen',
  'OpinionColumns',
  'Opinion',
  'EvidenceChip',
  'DecisionBar',
  'Timeline',
  'OpenQuestion',
] as const;

function existingComponent(name: string) {
  const component = baseLibrary.components[name];
  if (component === undefined) throw new Error(`component missing from the core library: ${name}`);
  return component;
}

const coreComponents = CORE_COMPONENTS.map(existingComponent);
const templateCoreComponents = coreComponents.map((component) => (component.name === 'Opinion' ? TemplateOpinion : component));

const firstCaseCoreRuntimeLibrary = createLibrary({
  root: 'Screen',
  components: coreComponents,
  actions: [decide, openEvidence, markOpinionNotUseful, refreshLookup, excludeOffer],
  componentGroups: [{ name: 'core', components: [...CORE_COMPONENTS] }],
});

const templateCoreRuntimeLibrary = createLibrary({
  root: 'Screen',
  components: templateCoreComponents,
  actions: [decide, openEvidence, markOpinionNotUseful, refreshLookup, excludeOffer],
  componentGroups: [{ name: 'core', components: [...CORE_COMPONENTS] }],
});

function reused(name: string) {
  return existingComponent(name);
}

// Every template library is derived with library.extend. Each derived library
// contains the core components and exactly one template extension.

export const GROUP_RUNTIME_LIBRARIES = {
  repair_or_replace: firstCaseCoreRuntimeLibrary.extend({
    components: {
      add: [reused('BudgetEnvelope'), reused('OfferCard'), reused('RepairShopCard'), AssetCard, DowntimeCard, FitCheck],
    },
  }),
  buy_or_wait: templateCoreRuntimeLibrary.extend({
    components: { add: [reused('OfferCard'), reused('WatchCard'), reused('BudgetEnvelope')] },
  }),
  renew_or_cancel: templateCoreRuntimeLibrary.extend({
    components: { add: [RenewalCard, CostTimeline, OfficialLink] },
  }),
  recover_money: templateCoreRuntimeLibrary.extend({
    components: { add: [LedgerMatch, OpenAmount, FollowUpDraft] },
  }),
  book_or_hold: templateCoreRuntimeLibrary.extend({
    components: { add: [reused('TripCostCard'), reused('TripMap'), ItineraryBoard, RefundTerms] },
  }),
  resolve_conflict: templateCoreRuntimeLibrary.extend({
    components: { add: [ConflictCard, BusyBlocks] },
  }),
  review_judgement: templateCoreRuntimeLibrary.extend({
    components: { add: [DiffSummary, Contradictions, ThesisCard, CashScenario] },
  }),
} as const;

export type TemplateGroupName = keyof typeof GROUP_RUNTIME_LIBRARIES;
