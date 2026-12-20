import { describe, expect, it } from 'vitest';
import { OPINION_STANCES } from '@lifeos/contracts';
import { advisorStance, challengerStance, mirrorStance } from '../opinions.js';
import { displayStances } from '../display-stances.js';

const mirrorNone = mirrorStance([], { type: 'repair_or_replace', urgencyBand: 'unknown', priceToBudgetBand: 'unknown' }, 1);

describe('displayStances', () => {
  it('shows insufficient history for a mirror without comparable decisions', () => {
    const out = displayStances({ mirror: mirrorNone, advisor: { stance: 'repair' }, challenger: { stance: 'abstain' } });
    expect(out.mirror).toBe('insufficient_history');
  });

  it('keeps the mirror choice when it is a stance word, and abstains otherwise', () => {
    expect(displayStances({ mirror: { status: 'ok', stance: 'replace' }, advisor: { stance: 'wait' }, challenger: { stance: 'abstain' } }).mirror).toBe('replace');
    expect(displayStances({ mirror: { status: 'ok', stance: 'replace_now' }, advisor: { stance: 'wait' }, challenger: { stance: 'abstain' } }).mirror).toBe('abstain');
  });

  it('maps every challenger ask, check, conflict and review onto question', () => {
    for (const stance of ['ask_missing_item_1', 'check_term_1', 'resolve_conflict', 'review_judgement']) {
      expect(displayStances({ mirror: mirrorNone, advisor: { stance: 'repair' }, challenger: { stance } }).challenger).toBe('question');
    }
    expect(displayStances({ mirror: mirrorNone, advisor: { stance: 'repair' }, challenger: { stance: 'abstain' } }).challenger).toBe('abstain');
  });

  it('keeps a challenger with nothing to challenge off question, on the closed list', () => {
    const clear = challengerStance({ missing: [], expiringTerms: [], conflictingEvidence: [], ruleOfThumbGap: false });
    const out = displayStances({ mirror: mirrorNone, advisor: { stance: 'repair' }, challenger: clear }).challenger;
    expect(out).not.toBe('question');
    expect(OPINION_STANCES).toContain(out);
  });

  it('keeps advisor option stances and abstains on an option without a stance word', () => {
    for (const stance of ['repair', 'replace', 'buy', 'wait', 'watch']) {
      expect(displayStances({ mirror: mirrorNone, advisor: { stance }, challenger: { stance: 'abstain' } }).advisor).toBe(stance);
    }
    expect(displayStances({ mirror: mirrorNone, advisor: { stance: 'replace_now' }, challenger: { stance: 'abstain' } }).advisor).toBe('abstain');
  });

  it('only ever returns words from the shared stance list', () => {
    const advisors = [advisorStance([], []), { stance: 'buy' }, { stance: 'watch' }, { stance: 'anything' }];
    const challengers = [
      challengerStance({ missing: ['missing_item_1'], expiringTerms: [], conflictingEvidence: [], ruleOfThumbGap: false }),
      challengerStance({ missing: [], expiringTerms: [], conflictingEvidence: [], ruleOfThumbGap: false }),
    ];
    for (const advisor of advisors) {
      for (const challenger of challengers) {
        const out = displayStances({ mirror: mirrorNone, advisor, challenger });
        for (const word of Object.values(out)) expect(OPINION_STANCES).toContain(word);
      }
    }
  });
});
