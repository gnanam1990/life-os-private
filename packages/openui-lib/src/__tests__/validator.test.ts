import { describe, expect, it } from 'vitest';
import { filterStatements, validateProgram } from '../server.js';
import { CANONICAL_COMPONENTS, EXAMPLE_PROGRAMS } from '../examples.js';

const IDS = ['case-1', 'offer-1', 'shop-1', 'watch-1', 'ev-1', 'ev-2', 'opt-1', 'opt-2', 'repair', 'replace', 'buy', 'wait', 'watch'];
const STANCES = { mirror: 'repair', advisor: 'repair', challenger: 'question' };
// The stances each example copies from its case description.
const EXAMPLE_STANCES: Record<keyof typeof EXAMPLE_PROGRAMS, typeof STANCES> = {
  repairOrReplace: STANCES,
  buyOrWait: { mirror: 'insufficient_history', advisor: 'watch', challenger: 'abstain' },
  questionsFirst: { mirror: 'insufficient_history', advisor: 'wait', challenger: 'question' },
};

function validate(text: string) {
  return validateProgram(filterStatements(text), new Set(IDS), STANCES);
}

describe('filterStatements (OpenUI issue #1978 workaround)', () => {
  it('T10: a reply that starts with a prose sentence still validates after filtering, never blank', () => {
    const prose = 'Here is the screen you asked for, composed from the case state.';
    const program = EXAMPLE_PROGRAMS.repairOrReplace;
    const result = validate(`${prose}\n${program}`);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.program).not.toBe('');
  });

  it('T10b: a reply that is only prose is rejected, never rendered blank', () => {
    const result = validate('I composed a screen for you.');
    expect(result.ok).toBe(false);
  });
});

describe('validateProgram', () => {
  it('T11: a reply cut off mid-line is rejected with a formatted error list', () => {
    const program = EXAMPLE_PROGRAMS.repairOrReplace;
    const cut = program.slice(0, program.length - 15);
    const result = validate(cut);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(typeof result.errors).toBe('string');
      expect(result.errors.length).toBeGreaterThan(0);
    }
  });

  it('T12: an unknown component is rejected', () => {
    const result = validate('bad = NotAComponent("x")\nroot = Screen("T", [bad])\n');
    expect(result.ok).toBe(false);
  });

  it('T12b: an ID the server did not supply is rejected', () => {
    const result = validate(
      'card = OfferCard("offer-999")\nroot = Screen("T", [card])\n',
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors).toContain('offer-999');
  });

  it('every example program parses with zero errors', () => {
    for (const [name, program] of Object.entries(EXAMPLE_PROGRAMS)) {
      const result = validateProgram(filterStatements(program), new Set(IDS), EXAMPLE_STANCES[name as keyof typeof EXAMPLE_PROGRAMS]);
      expect(result.ok, `example ${name}: ${result.ok ? '' : result.errors}`).toBe(true);
    }
  });

  it('an Opinion whose stance differs from the computed stance is rejected', () => {
    const program = EXAMPLE_PROGRAMS.repairOrReplace.replace(
      'mirrorOp = Opinion("repair"',
      'mirrorOp = Opinion("replace"',
    );
    const result = validate(program);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors).toContain('stance');
  });

  it('a program containing $640 as an argument is rejected', () => {
    const result = validate('q = OpenQuestion("Costs $640?", ["ev-1"])\nroot = Screen("T", [q])\n');
    expect(result.ok).toBe(false);
  });

  it('a program containing 640.00 as an argument is rejected', () => {
    const result = validate('q = OpenQuestion("Price is 640.00 now", ["ev-1"])\nroot = Screen("T", [q])\n');
    expect(result.ok).toBe(false);
  });

  it('a program with no statements is rejected', () => {
    expect(validate('').ok).toBe(false);
  });

  it('a program with statements but no root is rejected', () => {
    expect(validate('q = OpenQuestion("What broke?", ["ev-1"])\n').ok).toBe(false);
  });

  it('an empty Screen is rejected', () => {
    expect(validate('root = Screen("T", [])\n').ok).toBe(false);
  });

  it('an amount inside a reasons array is rejected', () => {
    const result = validate(
      'op = Opinion("repair", ["Costs $640"], [])\ncols = OpinionColumns(op, op, op)\nroot = Screen("T", [cols])\n',
    );
    expect(result.ok).toBe(false);
  });

  it('an amount with a currency code is rejected', () => {
    const result = validate('q = OpenQuestion("Is 640 USD fair?", ["ev-1"])\nroot = Screen("T", [q])\n');
    expect(result.ok).toBe(false);
  });

  it('a TripCostCard validates', () => {
    const result = validate('card = TripCostCard("case-1")\nroot = Screen("T", [card])\n');
    expect(result.ok).toBe(true);
  });

  it('an Opinion wrapped in a column array still gets its stance checked', () => {
    const result = validate(
      'op = Opinion("replace", [], [])\ncols = OpinionColumns([op], [op], [op])\nroot = Screen("T", [cols])\n',
    );
    expect(result.ok).toBe(false);
  });

  it('a reply missing only its final closing parenthesis is rejected', () => {
    const program = EXAMPLE_PROGRAMS.repairOrReplace;
    const cut = program.replace(/\)\n$/, '\n');
    const result = validate(cut);
    expect(result.ok).toBe(false);
  });

  it('a root that is not a Screen is rejected', () => {
    const result = validate('root = Timeline("case-1")\n');
    expect(result.ok).toBe(false);
  });
});

describe('canonical component list', () => {
  it('the library component names equal the canonical list for M04', () => {
    expect([...CANONICAL_COMPONENTS].sort()).toEqual(
      [
        'BudgetEnvelope',
        'DecisionBar',
        'EvidenceChip',
        'OfferCard',
        'OpenQuestion',
        'Opinion',
        'OpinionColumns',
        'RepairShopCard',
        'Screen',
        'Timeline',
        'TripCostCard',
        'TripMap',
        'WatchCard',
      ].sort(),
    );
  });
});
