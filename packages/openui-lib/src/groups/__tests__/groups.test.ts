import { createParser } from '@openuidev/lang-core';
import { describe, expect, it } from 'vitest';
import {
  CANONICAL_TEMPLATE_COMPONENTS,
  CORE_COMPONENTS,
  GROUP_SPECS,
  TEMPLATE_GROUP_COMPONENTS,
} from '../specs.js';
import { validateGroupProgram } from '../validate.js';

const GROUP_NAMES = [
  'repair_or_replace',
  'buy_or_wait',
  'renew_or_cancel',
  'recover_money',
  'book_or_hold',
  'resolve_conflict',
  'review_judgement',
] as const;

const ALLOWED_IDS = new Set([
  'case-1',
  'offer-1',
  'shop-1',
  'watch-1',
  'asset-1',
  'ev-1',
  'ev-2',
  'opt-1',
  'opt-2',
  'obligation-1',
  'component-1',
]);
const STANCES = { mirror: 'buy', advisor: 'buy', challenger: 'wait' };

describe('M22 template component groups', () => {
  it('component names equal the canonical list of thirty components', () => {
    expect([...CANONICAL_TEMPLATE_COMPONENTS].sort()).toEqual(
      [
        'AssetCard',
        'BudgetEnvelope',
        'BusyBlocks',
        'CashScenario',
        'ConflictCard',
        'Contradictions',
        'CostTimeline',
        'DecisionBar',
        'DiffSummary',
        'DowntimeCard',
        'EvidenceChip',
        'FitCheck',
        'FollowUpDraft',
        'ItineraryBoard',
        'LedgerMatch',
        'OfferCard',
        'OfficialLink',
        'OpenAmount',
        'OpenQuestion',
        'Opinion',
        'OpinionColumns',
        'RefundTerms',
        'RenewalCard',
        'RepairShopCard',
        'Screen',
        'ThesisCard',
        'Timeline',
        'TripCostCard',
        'TripMap',
        'WatchCard',
      ].sort(),
    );
  });

  it('there is one extension per template, with the plan section 23 component names', () => {
    expect(Object.keys(GROUP_SPECS).sort()).toEqual([...GROUP_NAMES].sort());
    expect(TEMPLATE_GROUP_COMPONENTS.repair_or_replace).toEqual([
      'BudgetEnvelope',
      'OfferCard',
      'RepairShopCard',
      'AssetCard',
      'DowntimeCard',
      'FitCheck',
    ]);
    expect(TEMPLATE_GROUP_COMPONENTS.buy_or_wait).toEqual(['OfferCard', 'WatchCard', 'BudgetEnvelope']);
    expect(TEMPLATE_GROUP_COMPONENTS.renew_or_cancel).toEqual(['RenewalCard', 'CostTimeline', 'OfficialLink']);
    expect(TEMPLATE_GROUP_COMPONENTS.recover_money).toEqual(['LedgerMatch', 'OpenAmount', 'FollowUpDraft']);
    expect(TEMPLATE_GROUP_COMPONENTS.book_or_hold).toEqual(['TripCostCard', 'TripMap', 'ItineraryBoard', 'RefundTerms']);
    expect(TEMPLATE_GROUP_COMPONENTS.resolve_conflict).toEqual(['ConflictCard', 'BusyBlocks']);
    expect(TEMPLATE_GROUP_COMPONENTS.review_judgement).toEqual([
      'DiffSummary',
      'Contradictions',
      'ThesisCard',
      'CashScenario',
    ]);
  });

  it('every example program of every group parses with zero errors and no unresolved references', () => {
    for (const name of GROUP_NAMES) {
      const group = GROUP_SPECS[name];
      const parser = createParser(group.schema as never, 'Screen');
      const result = parser.parse(group.exampleProgram);
      expect(result.meta.errors, `${name}: ${JSON.stringify(result.meta.errors)}`).toEqual([]);
      expect(result.meta.unresolved, `${name}: unresolved`).toEqual([]);
      expect(result.root?.typeName).toBe('Screen');
    }
  });

  it('each generation sees exactly the core group and one extension', () => {
    for (const name of GROUP_NAMES) {
      const group = GROUP_SPECS[name];
      const expected = [...CORE_COMPONENTS, ...TEMPLATE_GROUP_COMPONENTS[name]];
      expect([...group.componentNames].sort(), name).toEqual([...new Set(expected)].sort());
    }
  });

  it('each generated prompt is specific to one group and embeds a parsed example', () => {
    const prompts = new Set<string>();
    for (const name of GROUP_NAMES) {
      const group = GROUP_SPECS[name];
      prompts.add(group.systemPrompt);
      for (const component of TEMPLATE_GROUP_COMPONENTS[name]) {
        expect(group.systemPrompt).toContain(component);
      }
      const parser = createParser(group.schema as never, 'Screen');
      expect(parser.parse(group.exampleProgram).meta.errors).toEqual([]);
    }
    expect(prompts.size).toBe(GROUP_NAMES.length);
  });

  it('template opinions accept the template stance and validation still compares the coded stance', () => {
    const group = GROUP_SPECS.buy_or_wait;
    const program = `mirrorOp = Opinion("buy", ["Within reach"], ["ev-1"])
advisorOp = Opinion("buy", ["Complete offer"], ["ev-2"])
challengerOp = Opinion("wait", ["Price falling"], [])
columns = OpinionColumns(mirrorOp, advisorOp, challengerOp)
root = Screen("Buy or wait", [columns])
`;
    expect(validateGroupProgram(program, group, new Set(ALLOWED_IDS), STANCES).ok).toBe(true);
    expect(validateGroupProgram(program, group, new Set(ALLOWED_IDS), { ...STANCES, mirror: 'wait' }).ok).toBe(false);

    // A template group takes its own stance words, checked against code; the first-case group
    // takes only the shared list the code computes.
    const unknownStance = program.replace('Opinion("wait"', 'Opinion("lease"');
    expect(validateGroupProgram(unknownStance, group, new Set(ALLOWED_IDS), { ...STANCES, challenger: 'lease' }).ok).toBe(true);
    expect(validateGroupProgram(unknownStance, group, new Set(ALLOWED_IDS), STANCES).ok).toBe(false);
    expect(validateGroupProgram(unknownStance, GROUP_SPECS.repair_or_replace, new Set(ALLOWED_IDS), { ...STANCES, challenger: 'lease' }).ok).toBe(false);
  });


  it('group validation rejects a standalone opinion whose column stance cannot be checked', () => {
    const group = GROUP_SPECS.buy_or_wait;
    const program = 'opinion = Opinion("buy", ["Within reach"], ["ev-1"])\nroot = Screen("Buy or wait", [opinion])\n';
    const result = validateGroupProgram(program, group, new Set(ALLOWED_IDS), STANCES);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors).toContain('standalone opinion');
  });

  it('group validation rejects an unknown ID and an amount-like label', () => {
    const group = GROUP_SPECS.buy_or_wait;
    const program = 'watch = WatchCard("watch-999")\nroot = Screen("Buy or wait", [watch])\n';
    const unknown = validateGroupProgram(program, group, new Set(ALLOWED_IDS), STANCES);
    expect(unknown.ok).toBe(false);

    const amount = validateGroupProgram(
      'q = OpenQuestion("Is 640 USD fair?", ["ev-1"])\nroot = Screen("Buy or wait", [q])\n',
      group,
      new Set(ALLOWED_IDS),
      STANCES,
    );
    expect(amount.ok).toBe(false);

    const currencyFirst = validateGroupProgram(
      'q = OpenQuestion("Is USD 640 fair?", ["ev-1"])\nroot = Screen("Buy or wait", [q])\n',
      group,
      new Set(ALLOWED_IDS),
      STANCES,
    );
    expect(currencyFirst.ok).toBe(false);
  });
});
