import { describe, expect, it } from 'vitest';
import { caseTitle } from '../case-title.js';

// QA 0.1.0: the thread and case title was the whole first message, amounts and all.
describe('caseTitle', () => {
  it('is the first sentence of the objective, without its full stop', () => {
    expect(caseTitle('Our washing machine stopped draining. The repair shop quoted ₹6,500 to replace the drain pump. My budget this month is ₹40,000.')).toBe('Our washing machine stopped draining');
  });

  it('cuts a long first sentence at a word, under 60 characters, with an ellipsis', () => {
    const title = caseTitle('The fridge in the kitchen has been making a loud clicking noise every night since the power cut last week');
    expect(title.length).toBeLessThanOrEqual(60);
    expect(title.endsWith('…')).toBe(true);
    expect(title).toMatch(/^The fridge in the kitchen has been making a loud clicking\b/);
  });

  it('keeps a short objective as typed, and a question keeps its mark', () => {
    expect(caseTitle('Repair or replace the dishwasher')).toBe('Repair or replace the dishwasher');
    expect(caseTitle('Should I fix the bike?')).toBe('Should I fix the bike?');
  });

  it('never returns an empty title', () => {
    expect(caseTitle('   ')).toBe('Case');
  });
});
