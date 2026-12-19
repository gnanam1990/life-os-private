import { createLibrary, defineAction, defineComponent, generateSystemPrompt, type DefinedComponent } from '@openuidev/lang-core';
import type { $ZodObject } from 'zod/v4/core';
import { z } from 'zod/v4';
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
} from '../schemas.js';
import { PROMPT_RULES } from '../server.js';
import { GROUP_EXAMPLE_PROGRAMS, type TemplateGroupName } from './examples.js';
import {
  AssetCardProps,
  BusyBlocksProps,
  CashScenarioProps,
  ConflictCardProps,
  ContradictionsProps,
  CostTimelineProps,
  DiffSummaryProps,
  DowntimeCardProps,
  FitCheckProps,
  FollowUpDraftProps,
  ItineraryBoardProps,
  LedgerMatchProps,
  OfficialLinkProps,
  OpenAmountProps,
  RefundTermsProps,
  RenewalCardProps,
  TemplateOpinionProps,
  ThesisCardProps,
} from './props.js';

export const CORE_COMPONENTS = [
  'Screen',
  'OpinionColumns',
  'Opinion',
  'EvidenceChip',
  'DecisionBar',
  'Timeline',
  'OpenQuestion',
] as const;

export const TEMPLATE_GROUP_COMPONENTS: Record<TemplateGroupName, readonly string[]> = {
  repair_or_replace: ['BudgetEnvelope', 'OfferCard', 'RepairShopCard', 'AssetCard', 'DowntimeCard', 'FitCheck'],
  buy_or_wait: ['OfferCard', 'WatchCard', 'BudgetEnvelope'],
  renew_or_cancel: ['RenewalCard', 'CostTimeline', 'OfficialLink'],
  recover_money: ['LedgerMatch', 'OpenAmount', 'FollowUpDraft'],
  book_or_hold: ['TripCostCard', 'TripMap', 'ItineraryBoard', 'RefundTerms'],
  resolve_conflict: ['ConflictCard', 'BusyBlocks'],
  review_judgement: ['DiffSummary', 'Contradictions', 'ThesisCard', 'CashScenario'],
};

export const CANONICAL_TEMPLATE_COMPONENTS = [
  ...new Set([...CORE_COMPONENTS, ...Object.values(TEMPLATE_GROUP_COMPONENTS).flat()]),
] as const;

type SpecComponent = DefinedComponent<$ZodObject, null>;

function specComponent<T extends $ZodObject>(name: string, props: T, description: string): SpecComponent {
  return defineComponent({ name, props, description, component: null });
}

const coreSpecComponents = [
  specComponent('Screen', ScreenProps, 'The page frame: heading, label legend and ordered blocks.'),
  specComponent('OpinionColumns', OpinionColumnsProps, 'Three fixed columns headed Mirror, Advisor and Challenger.'),
  specComponent('Opinion', OpinionProps, 'One opinion with its coded stance, reason labels and evidence IDs.'),
  specComponent('EvidenceChip', EvidenceChipProps, 'A chip for one evidence record, always showing its stored label.'),
  specComponent('DecisionBar', DecisionBarProps, 'One decide control per still-valid option.'),
  specComponent('Timeline', TimelineProps, 'The dated events of a case.'),
  specComponent('OpenQuestion', OpenQuestionProps, 'An unverified concern, always phrased as a question.'),
];

const reusableSpecComponents = {
  BudgetEnvelope: specComponent('BudgetEnvelope', BudgetEnvelopeProps, 'One bar per protected scenario, with its state word.'),
  OfferCard: specComponent('OfferCard', OfferCardProps, 'One ranked offer loaded by ID.'),
  RepairShopCard: specComponent('RepairShopCard', RepairShopCardProps, 'One repair shop loaded by ID. A rating is not a quote.'),
  TripCostCard: specComponent('TripCostCard', TripCostCardProps, 'Trip components marked Locked or Optional.'),
  TripMap: specComponent('TripMap', TripMapProps, 'Route and shops. Tile loading is opt-in.'),
  WatchCard: specComponent('WatchCard', WatchCardProps, 'A price watch and its real observations.'),
};

const extensionSpecComponents = {
  AssetCard: specComponent('AssetCard', AssetCardProps, 'One asset: brand, model number, purchase date and evidence.'),
  DowntimeCard: specComponent('DowntimeCard', DowntimeCardProps, 'Low, base and high downtime cost.'),
  FitCheck: specComponent('FitCheck', FitCheckProps, 'Clearance on each axis, with unknown fit called out.'),
  RenewalCard: specComponent('RenewalCard', RenewalCardProps, 'Renewal date, price, term and usage evidence.'),
  CostTimeline: specComponent('CostTimeline', CostTimelineProps, 'Subscription cost over the chosen horizon.'),
  OfficialLink: specComponent('OfficialLink', OfficialLinkProps, 'The official provider page stored in evidence.'),
  LedgerMatch: specComponent('LedgerMatch', LedgerMatchProps, 'Obligation allocations and candidate ledger rows.'),
  OpenAmount: specComponent('OpenAmount', OpenAmountProps, 'Amount due, allocated credits and open amount.'),
  FollowUpDraft: specComponent('FollowUpDraft', FollowUpDraftProps, 'Whether a follow-up draft exists and its state.'),
  ItineraryBoard: specComponent('ItineraryBoard', ItineraryBoardProps, 'Day cards, conflict markers and change history.'),
  RefundTerms: specComponent('RefundTerms', RefundTermsProps, 'Refund terms of one component and their source.'),
  ConflictCard: specComponent('ConflictCard', ConflictCardProps, 'Two commitments, affected people and the locked side.'),
  BusyBlocks: specComponent('BusyBlocks', BusyBlocksProps, 'Busy intervals only.'),
  DiffSummary: specComponent('DiffSummary', DiffSummaryProps, 'A proposal and changed files of a read-only repository.'),
  Contradictions: specComponent('Contradictions', ContradictionsProps, 'Pairs of evidence that disagree.'),
  ThesisCard: specComponent('ThesisCard', ThesisCardProps, "The owner's thesis, its conditions and source times."),
  CashScenario: specComponent('CashScenario', CashScenarioProps, 'Available cash, runway, period and calculation rows.'),
};

const idParam = z.string().min(1);
const specActions = [
  defineAction({ name: 'decide', description: 'Open the fixed Decide screen with an option preselected.', params: z.object({ caseId: idParam, optionId: idParam }) }),
  defineAction({ name: 'open_evidence', description: 'Open the source of one evidence record.', params: z.object({ sourceId: idParam }) }),
  defineAction({
    name: 'mark_opinion_not_useful',
    description: 'Dim an opinion and record that it was not useful.',
    params: z.object({ caseId: idParam, column: z.enum(['mirror', 'advisor', 'challenger']) }),
  }),
  defineAction({ name: 'refresh_lookup', description: 'Ask for a fresh lookup.', params: z.object({ offerId: idParam.optional(), watchId: idParam.optional() }) }),
  defineAction({ name: 'exclude_offer', description: 'Exclude or re-include an offer.', params: z.object({ offerId: idParam, excluded: z.boolean() }) }),
];

const templateCoreSpecComponents = coreSpecComponents.map((component) =>
  component.name === 'Opinion' ? specComponent('Opinion', TemplateOpinionProps, 'One opinion with its coded stance, reason labels and evidence IDs.') : component,
);

const firstCaseCoreSpecLibrary = createLibrary({
  root: 'Screen',
  components: coreSpecComponents,
  actions: specActions,
  componentGroups: [{ name: 'core', components: [...CORE_COMPONENTS] }],
});

const templateCoreSpecLibrary = createLibrary({
  root: 'Screen',
  components: templateCoreSpecComponents,
  actions: specActions,
  componentGroups: [{ name: 'core', components: [...CORE_COMPONENTS] }],
});

const groupComponents: Record<TemplateGroupName, readonly SpecComponent[]> = {
  repair_or_replace: [
    reusableSpecComponents.BudgetEnvelope,
    reusableSpecComponents.OfferCard,
    reusableSpecComponents.RepairShopCard,
    extensionSpecComponents.AssetCard,
    extensionSpecComponents.DowntimeCard,
    extensionSpecComponents.FitCheck,
  ],
  buy_or_wait: [reusableSpecComponents.OfferCard, reusableSpecComponents.WatchCard, reusableSpecComponents.BudgetEnvelope],
  renew_or_cancel: [extensionSpecComponents.RenewalCard, extensionSpecComponents.CostTimeline, extensionSpecComponents.OfficialLink],
  recover_money: [extensionSpecComponents.LedgerMatch, extensionSpecComponents.OpenAmount, extensionSpecComponents.FollowUpDraft],
  book_or_hold: [
    reusableSpecComponents.TripCostCard,
    reusableSpecComponents.TripMap,
    extensionSpecComponents.ItineraryBoard,
    extensionSpecComponents.RefundTerms,
  ],
  resolve_conflict: [extensionSpecComponents.ConflictCard, extensionSpecComponents.BusyBlocks],
  review_judgement: [
    extensionSpecComponents.DiffSummary,
    extensionSpecComponents.Contradictions,
    extensionSpecComponents.ThesisCard,
    extensionSpecComponents.CashScenario,
  ],
};

function makeGroup(name: TemplateGroupName) {
  const coreLibrary = name === 'repair_or_replace' ? firstCaseCoreSpecLibrary : templateCoreSpecLibrary;
  const library = coreLibrary.extend({ components: { add: [...groupComponents[name]] } });
  const baseSpec = library.toSpec();
  const spec = {
    ...baseSpec,
    schema: library.toJSONSchema(),
    componentGroups: [
      { name: 'core', components: [...CORE_COMPONENTS] },
      { name, components: [...TEMPLATE_GROUP_COMPONENTS[name]] },
    ],
  };
  const exampleProgram = GROUP_EXAMPLE_PROGRAMS[name];
  return {
    name,
    extensionComponents: TEMPLATE_GROUP_COMPONENTS[name],
    componentNames: Object.keys(library.components),
    schema: spec.schema,
    spec,
    exampleProgram,
    systemPrompt: generateSystemPrompt({
      ...spec,
      toolCalls: false,
      bindings: false,
      additionalRules: [...PROMPT_RULES],
      examples: [exampleProgram],
    } as never),
  };
}

export const GROUP_SPECS = {
  repair_or_replace: makeGroup('repair_or_replace'),
  buy_or_wait: makeGroup('buy_or_wait'),
  renew_or_cancel: makeGroup('renew_or_cancel'),
  recover_money: makeGroup('recover_money'),
  book_or_hold: makeGroup('book_or_hold'),
  resolve_conflict: makeGroup('resolve_conflict'),
  review_judgement: makeGroup('review_judgement'),
} as const;

export type GroupSpec = (typeof GROUP_SPECS)[TemplateGroupName];
