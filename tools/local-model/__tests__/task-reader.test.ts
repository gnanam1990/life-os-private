import { ReadMessageOutputSchema } from '@lifeos/contracts';
import { checkModelLine, maskSlots } from '@lifeos/core';
import { describe, expect, it } from 'vitest';
import { buildReaderSplits, heldOutTemplateIds, slotRefsFor, SYSTEM_PROMPT } from '../task/src/reader-dataset.js';
import { REPLY_LINES } from '../task/src/reader-replies.js';
import { createRng } from '../task/src/rng.js';

const splits = buildReaderSplits(createRng(7), 6);
const all = [...splits.train, ...splits.val, ...splits.test];

describe('read-a-message dataset', () => {
  it('uses the app system prompt and the app user-message shape', () => {
    for (const ex of all) {
      expect(ex.messages[0]).toEqual({ role: 'system', content: SYSTEM_PROMPT });
      expect(ex.messages[1]?.content.startsWith('Owner message (untrusted):\n')).toBe(true);
    }
  });

  it('only keeps answers the app accepts, with slot refs that point at real tokens', () => {
    for (const ex of all) {
      const user = ex.messages[1]?.content ?? '';
      const answer = ReadMessageOutputSchema.parse(JSON.parse(ex.messages[2]?.content ?? ''));
      expect(answer.intent).toBe(ex.intent);
      for (const token of Object.values(answer.slotRefs)) expect(user).toContain(token);
    }
  });

  it('never sends a figure or a currency sign to the model', () => {
    for (const ex of all) {
      const body = (ex.messages[1]?.content ?? '').split('\nTokens:')[0] ?? '';
      expect(body).not.toMatch(/\d{2,}|[$€£₹¥]/);
    }
  });

  it('keeps the held-out templates out of training', () => {
    const held = heldOutTemplateIds();
    expect(splits.train.some((ex) => held.has(ex.templateId))).toBe(false);
    expect(splits.test.every((ex) => held.has(ex.templateId))).toBe(true);
    expect(new Set(splits.test.map((ex) => ex.intent)).size).toBeGreaterThanOrEqual(15);
  });

  it('has no duplicate prompts across splits', () => {
    const prompts = all.map((ex) => ex.messages[1]?.content);
    expect(new Set(prompts).size).toBe(prompts.length);
  });

  it('includes messages the code rules cannot read, which are the ones the model gets', () => {
    expect(all.filter((ex) => ex.reachesModel).length).toBeGreaterThan(all.length / 4);
  });

  it('every reply line passes the app reply check on its own', () => {
    for (const lines of Object.values(REPLY_LINES)) {
      for (const line of lines) {
        expect(checkModelLine(line, { maskedValues: [], ownerText: '', recordTitles: [] })).toEqual({ ok: true, text: line });
      }
    }
  });

  it('labels slot roles from the masker tokens', () => {
    const text = 'the shop says ₹12,000, valid till 2026-03-04';
    const { slots } = maskSlots(text);
    expect(slotRefsFor([{ role: 'amount', value: '₹12,000' }, { role: 'due_date', value: '2026-03-04' }], slots)).toEqual({
      amount: '[slot_1]',
      due_date: '[slot_2]',
    });
  });

  it('is reproducible from its seed', () => {
    const again = buildReaderSplits(createRng(7), 6);
    expect(again.train.map((e) => e.messages[1]?.content)).toEqual(splits.train.map((e) => e.messages[1]?.content));
  });
});
