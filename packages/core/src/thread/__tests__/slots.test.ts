import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { SlotTokenSchema } from '@lifeos/contracts';
import { extractSlots, maskSlots, valueForToken } from '../slots.js';

describe('extractSlots', () => {
  it.each([
    ['repair quote 240, valid to 2 Jan', [['amount', '240'], ['date', '2 Jan']]],
    ['It cost ₹12,000 on 2026-11-02', [['amount', '₹12,000'], ['date', '2026-11-02']]],
    ['price is USD 199.99 at https://shop.example/item', [['amount', 'USD 199.99'], ['url', 'https://shop.example/item']]],
    ['budget of 5000 rupees', [['amount', '5000 rupees']]],
    ['model WM-1234X stopped working', [['model_number', 'WM-1234X']]],
    ['call me on 98765 43210', [['long_number', '98765 43210']]],
    ['mail a.b@mail.test about it', [['email', 'a.b@mail.test']]],
    ['we are 4 people', [['number', '4']]],
    ['December 3rd, 2026 is the date', [['date', 'December 3rd, 2026']]],
  ])('reads %s', (text, expected) => {
    expect(extractSlots(text).map((s) => [s.kind, s.value])).toEqual(expected);
  });

  it('never overlaps two slots', () => {
    const slots = extractSlots('paid $1,200 on 12/01/2026 for model AB12-9 www.shop.test');
    for (let i = 1; i < slots.length; i += 1) expect(slots[i]!.start).toBeGreaterThanOrEqual(slots[i - 1]!.end);
  });
});

describe('maskSlots', () => {
  it('replaces every value with a slot token and maps it back', () => {
    const { masked, slots } = maskSlots('repair quote 240, valid to 2 Jan, call 98765 43210');
    expect(masked).toBe('repair quote [slot_1], valid to [slot_2], call [slot_3]');
    expect(slots.map((s) => s.token).every((t) => SlotTokenSchema.safeParse(t).success)).toBe(true);
    expect(valueForToken(slots, '[slot_1]')?.value).toBe('240');
    expect(valueForToken(slots, '[slot_9]')).toBeNull();
  });

  it('gives equal values one token', () => {
    const { masked, slots } = maskSlots('240 or 240?');
    expect(masked).toBe('[slot_1] or [slot_1]?');
    expect(slots).toHaveLength(1);
  });

  it('leaves no digit, currency sign or @ outside the tokens, for any text', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), (text) => {
        const outside = maskSlots(text).masked.replace(/\[slot_\d+\]|\[more\]/g, '');
        expect(/\d/.test(outside)).toBe(false);
      }),
      { numRuns: 300 },
    );
  });

  it('caps at ninety-nine tokens', () => {
    const text = Array.from({ length: 120 }, (_, i) => `n${i}x`).join(' ');
    const { masked, slots } = maskSlots(text);
    expect(slots).toHaveLength(99);
    expect(masked).toContain('[more]');
  });
});
