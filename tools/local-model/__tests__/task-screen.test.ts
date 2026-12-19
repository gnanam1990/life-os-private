import { CaseDescriptionSchema } from '@lifeos/contracts';
import { deepScanForLeaks } from '@lifeos/core';
import { filterStatements, validateProgram } from '@lifeos/openui-lib/server';
import { describe, expect, it } from 'vitest';
import { createRng } from '../task/src/rng.js';
import { allowedIdsOf, buildScreenExample, expectedStancesOf, SCREEN_SYSTEM_PROMPT } from '../task/src/screen-dataset.js';

const examples = Array.from({ length: 400 }, (_, i) => buildScreenExample(createRng(11 + i), i));

describe('compose-a-screen dataset', () => {
  it('sends the exact ModelClient system prompt and a valid case description', () => {
    for (const ex of examples) {
      expect(ex.messages[0]?.content).toBe(SCREEN_SYSTEM_PROMPT);
      const cd = CaseDescriptionSchema.parse(JSON.parse(ex.messages[1]?.content ?? ''));
      expect(deepScanForLeaks(cd)).toEqual([]);
    }
  });

  it('every target passes the app validator after filterStatements', () => {
    for (const ex of examples) {
      const cd = CaseDescriptionSchema.parse(JSON.parse(ex.messages[1]?.content ?? ''));
      const target = ex.messages.at(-1)?.content ?? '';
      const verdict = validateProgram(filterStatements(target), allowedIdsOf(cd), expectedStancesOf(cd));
      expect(verdict.ok, verdict.ok ? '' : verdict.errors).toBe(true);
      // filterStatements only appends a newline: the target has no line it would drop.
      expect(filterStatements(target).trimEnd()).toBe(target);
    }
  });

  it('retry examples carry a first attempt the app really rejects', () => {
    const retries = examples.filter((ex) => ex.retry);
    expect(retries.length).toBeGreaterThan(10);
    for (const ex of retries) {
      expect(ex.messages).toHaveLength(5);
      expect(ex.messages[3]?.content.startsWith('The program failed validation. Fix it. Errors:\n')).toBe(true);
    }
  });

  it('covers every case type and both description shapes', () => {
    expect(new Set(examples.map((ex) => ex.caseType)).size).toBe(7);
    expect(examples.some((ex) => ex.rich)).toBe(true);
    expect(examples.some((ex) => !ex.rich)).toBe(true);
  });

  it('never writes an amount or a currency sign in a target', () => {
    for (const ex of examples) expect(ex.messages.at(-1)?.content).not.toMatch(/[$€£₹¥]/);
  });
});
