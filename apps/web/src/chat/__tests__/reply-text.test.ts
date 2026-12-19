import { describe, expect, it } from 'vitest';
import { formPrefill } from '@lifeos/core';
import { ownerTextOf } from '../reply-text.js';
import { id, message, ownerMessage } from './fixtures.js';

// A form card fills in from the owner's own words. When the owner picked "Open a case from this",
// the reply answers the chip's message, which points at the message the case was opened from.

const words = 'Washing machine makes a grinding sound. Quote 4500, new one 32000.';
const original = ownerMessage(words, { id: id('msg', 'B'), seq: 1 });
const choices = message({ id: id('msg', 'C'), seq: 2, replyTo: original.id, parts: [] });
const chip = ownerMessage('Open a case from this', { id: id('msg', 'D'), seq: 3, replyTo: original.id });
const reply = message({ id: id('msg', 'E'), seq: 4, replyTo: chip.id, parts: [] });

describe('ownerTextOf', () => {
  it('reads the words a chip stood for, not the chip label', () => {
    const text = ownerTextOf([original, choices, chip, reply], reply.replyTo);
    expect(text).toBe(words);
    const prefill = formPrefill(text ?? '', '2026-12-19');
    expect(prefill.amount?.value).toBe('4500');
    expect(prefill.offer?.value).toBe('32000');
  });

  it('reads a typed message directly', () => {
    expect(ownerTextOf([original], original.id)).toBe(words);
  });

  it('falls back to the chip label when the earlier words are not loaded', () => {
    expect(ownerTextOf([chip, reply], reply.replyTo)).toBe('Open a case from this');
  });
});
