import { describe, expect, it } from 'vitest';
import { CopyKeySchema } from '@lifeos/contracts';
import { checkModelLine, likelyNames } from '../model-line.js';
import { COPY, copySlots, isCopyKey, renderCopy, type CopyTableKey } from '../copy.js';

const context = {
  maskedValues: ['240', 'WM-1234X'],
  ownerText: 'The shop owner Ravi quoted 240 for model WM-1234X',
  recordTitles: ['Washing machine drum is noisy', 'Home assets and repair'],
};

describe('checkModelLine', () => {
  it('keeps short plain prose', () => {
    expect(checkModelLine('That sounds worth a closer look, so here is the case.', context)).toEqual({
      ok: true,
      text: 'That sounds worth a closer look, so here is the case.',
    });
  });

  it.each([
    ['It costs 240.', 'contract'],
    ['About $ fifty.', 'contract'],
    ['Write to me@shop', 'contract'],
    ['See https://shop.test', 'contract'],
    ['That is around two hundred rupees.', 'money or number word'],
    ['I sent the message to the shop.', 'claim'],
    ['Your order is booked.', 'claim'],
    ['Share your card number with me.', 'account detail'],
    ['Ravi seems helpful.', 'name'],
    ['The model wm-1234x is old.', 'contract'],
    ['Let us look at washing machine drum is noisy together.', 'record title'],
    ['Maybe Priya can help.', 'name'],
    ['[slot_1] is high.', 'contract'],
  ])('refuses %s (%s)', (text, reason) => {
    const verdict = checkModelLine(text, context);
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.reason).toBe(reason);
  });

  it('refuses anything that is not text or is too long', () => {
    expect(checkModelLine(42, context).ok).toBe(false);
    expect(checkModelLine('a'.repeat(281), context).ok).toBe(false);
    expect(checkModelLine('', context).ok).toBe(false);
  });

  it('finds likely names inside sentences only', () => {
    expect(likelyNames('Hello there. The plumber Arun came. I paid him.')).toEqual(['arun']);
  });
});

describe('COPY table', () => {
  const keys = Object.keys(COPY) as CopyTableKey[];

  it('every key is a valid copy key', () => {
    for (const key of keys) expect(CopyKeySchema.safeParse(key).success, key).toBe(true);
  });

  it('every line is plain English with no figure and no assistant words', () => {
    for (const key of keys) {
      const text = COPY[key];
      expect(text.length, key).toBeGreaterThan(0);
      expect(text.length, key).toBeLessThanOrEqual(200);
      expect(/\d/.test(text), key).toBe(false);
      expect(/[$€£₹¥@]/.test(text), key).toBe(false);
      expect(/\b(AI|assistant|prompt|chatbot|Ask)\b/.test(text), key).toBe(false);
      // Never claims that anything left or was bought; only the fixed "nothing" phrasing.
      expect(/\b(was sent|were sent|bought|booked for you|approved)\b/i.test(text), key).toBe(false);
    }
  });

  it('slots are snake case and render', () => {
    expect(copySlots('case_opened')).toEqual(['case']);
    expect(renderCopy('case_opened', { case: 'Dishwasher' })).toBe('Case opened: Dishwasher.');
    expect(renderCopy('case_opened')).toBe('Case opened: {case}.');
    expect(isCopyKey('case_opened')).toBe(true);
    expect(isCopyKey('toString')).toBe(false);
  });

  it('has a choice label for every intent and "Something else"', async () => {
    const { ThreadIntentSchema } = await import('@lifeos/contracts');
    for (const intent of [...ThreadIntentSchema.options, 'open_library']) {
      expect(isCopyKey(`intent_${intent}`), intent).toBe(true);
    }
  });
});
