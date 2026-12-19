import fc from 'fast-check';
import { expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { missing, labeled } from '../../labels/labels.js';
import type { EngineInput, TripComponentInput } from '../engine.js';
import { buildScenarios, stateFor } from '../engine.js';

const USD = 'USD';

const arbComponent: fc.Arbitrary<TripComponentInput> = fc.record({
  id: fc.stringMatching(/^comp_[a-z0-9]+$/),
  amount: fc.record({ amountMinor: fc.integer({ min: 0, max: 1000000 }), currency: fc.constant(USD) }),
  locked: fc.boolean(),
  enabled: fc.boolean(),
  refundableUntil: fc.constant(null),
});

const arbInput: fc.Arbitrary<EngineInput> = fc.record({
  currency: fc.constant(USD),
  envelope: fc.record({ amountMinor: fc.integer({ min: 0, max: 20000000 }), currency: fc.constant(USD) }),
  tightMargin: fc.record({ amountMinor: fc.integer({ min: 0, max: 100000 }), currency: fc.constant(USD) }),
  // Ids are unique by construction; a locked and an unlocked component must never share one.
  trip: fc.array(arbComponent, { minLength: 1, maxLength: 4 }).map((list) => list.map((c, i) => ({ ...c, id: `comp_${i}` }))),
  repairQuote: fc.record({
    amount: fc.record({ amountMinor: fc.integer({ min: 0, max: 1000000 }), currency: fc.constant(USD) }),
    validUntil: fc.constant(null),
  }),
  replacement: fc.record({
    price: fc.record({ amountMinor: fc.integer({ min: 0, max: 1000000 }), currency: fc.constant(USD) }).map((m) => labeled(m, 'observed')),
    delivery: fc.record({ amountMinor: fc.integer({ min: 0, max: 100000 }), currency: fc.constant(USD) }).map((m) => labeled(m, 'observed')),
    installation: fc.constant(missing()),
    discount: fc.constant(missing()),
  }),
  now: fc.constant('2030-03-01'),
});

it('remaining always equals free minus cost', () => {
  fc.assert(
    fc.property(arbInput, (input) => {
      for (const s of buildScenarios(input)) {
        if (s.remaining !== null && s.free !== null && s.cost !== null) {
          expect(s.remaining.amountMinor).toBe(s.free.amountMinor - s.cost.amountMinor);
        }
      }
    }),
  );
});

it('no generated scenario removes a locked component', () => {
  fc.assert(
    fc.property(arbInput, (input) => {
      const lockedIds = new Set(input.trip.filter((c) => c.locked).map((c) => c.id));
      for (const s of buildScenarios(input)) {
        for (const removed of s.removedComponentIds) {
          expect(lockedIds.has(removed)).toBe(false);
        }
      }
    }),
  );
});

it('an incomplete scenario is never ranked among costed options', () => {
  fc.assert(
    fc.property(arbInput, (input) => {
      for (const s of buildScenarios(input)) {
        if (s.state === 'incomplete') {
          expect(s.remaining).toBeNull();
          expect(s.cost).toBeNull();
        }
      }
    }),
  );
});

it('stateFor boundaries: margin edge cases', () => {
  const margin = { amountMinor: 10000, currency: USD };
  expect(stateFor({ amountMinor: 10000, currency: USD }, margin)).toBe('fits');
  expect(stateFor({ amountMinor: 9999, currency: USD }, margin)).toBe('fits_tight');
  expect(stateFor({ amountMinor: 0, currency: USD }, margin)).toBe('fits_tight');
  expect(stateFor({ amountMinor: -1, currency: USD }, margin)).toBe('shortfall');
});

it('no arithmetic on raw numbers named like amounts outside money/', () => {
  const srcRoot = join(process.cwd(), 'packages/core/src');
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) {
        if (entry !== '__tests__') walk(full);
        continue;
      }
      if (!full.endsWith('.ts')) continue;
      if (full.includes(`${join('core', 'src', 'money')}`)) continue;
      const text = readFileSync(full, 'utf8');
      for (const line of text.split('\n')) {
        if (/\bamount\b\s*[+\-*/]\s*\d|\d\s*[+*/]\s*\bamount\b/.test(line) && !line.includes('amountMinor')) {
          offenders.push(`${full}: ${line.trim()}`);
        }
      }
    }
  };
  walk(srcRoot);
  expect(offenders).toEqual([]);
});
