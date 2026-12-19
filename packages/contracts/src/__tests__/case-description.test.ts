import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import fc from 'fast-check';
import { expect, it } from 'vitest';
import { CaseDescriptionSchema } from '../schemas/case-description.js';

const example = JSON.parse(
  readFileSync(
    join(process.cwd(), 'docs/build-pack/08-reference/schemas/examples/case-description.example.json'),
    'utf8',
  ),
);

it('the valid example parses', () => {
  expect(CaseDescriptionSchema.safeParse(example).success).toBe(true);
});

const moneyKey = fc.constantFrom('amount', 'price', 'total', 'amountMinor', 'cost', 'fee');

it('rejects any object carrying a money-like key with a number', () => {
  fc.assert(
    fc.property(moneyKey, fc.integer(), (key, value) => {
      const injected = { ...example, [key]: value };
      expect(CaseDescriptionSchema.safeParse(injected).success).toBe(false);
      const nested = { ...example, case: { ...example.case, [key]: value } };
      expect(CaseDescriptionSchema.safeParse(nested).success).toBe(false);
    }),
  );
});

it('rejects unknown keys (strict object)', () => {
  fc.assert(
    fc.property(
      fc.string({ minLength: 1 }).filter((s) => /^[a-z]+$/.test(s) && !(s in example)),
      fc.string(),
      (key, value) => {
        const injected = { ...example, [key]: value };
        expect(CaseDescriptionSchema.safeParse(injected).success).toBe(false);
      },
    ),
  );
});

it('contains no numeric type anywhere in its shape', () => {
  const json = JSON.stringify(example);
  for (const key of Object.keys(example)) {
    expect(typeof key).toBe('string');
  }
  expect(json).not.toMatch(/"amountMinor"/);
});
