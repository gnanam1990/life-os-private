import { describe, expect, it } from 'vitest';
import type { ThreadIntent } from '@lifeos/contracts';
import { caseObjectiveFrom, caseTemplateFor, choiceIntents, resolveIntentByRules } from '../rules.js';
import { extractSlots } from '../slots.js';

function intentOf(text: string, threadHasCase = false, hasAttachments = false): ThreadIntent | null {
  return resolveIntentByRules({ text, slots: extractSlots(text), hasAttachments, threadHasCase }).intent;
}

describe('resolveIntentByRules', () => {
  it.each<[string, boolean, ThreadIntent | null]>([
    ['help', false, 'help'],
    ['What is open today?', false, 'show_today'],
    ['show me the receipt', true, 'show_receipt'],
    ['anything waiting for my approval?', false, 'show_approvals'],
    ['My washing machine drum is noisy', false, 'open_case'],
    ['open a case', false, 'open_case'],
    ['repair quote 240, valid to 2 Jan', true, 'add_quote'],
    ['look up prices for this model', true, 'lookup_prices'],
    ['who can repair it nearby?', true, 'lookup_repair_shops'],
    ['my budget is 50000', true, 'set_envelope'],
    ['can I afford it?', true, 'show_plan_impact'],
    ['what do you think?', true, 'show_opinions'],
    ['I will go with the repair', true, 'decide'],
    ['it worked, here is the outcome', true, 'record_outcome'],
    ['watch this model and tell me when it drops', true, 'watch'],
    ['draft a message to the shop', true, 'draft_message'],
    ['what model number is on the invoice?', false, 'question_about_document'],
    ['flight on 3 March for 12000', true, 'add_trip_component'],
    ['hmm', false, null],
  ])('%s (case: %s) reads as %s', (text, hasCase, expected) => {
    expect(intentOf(text, hasCase)).toBe(expected);
  });

  it.each([
    'Open a case: Washing machine stopped spinning. Repair quote 4500, new one 32000. Repair or replace?',
    'Open a case: compare the quote 4500 with a new one at 32000',
    'open a new case - look up prices for a 7 kg washer',
    'Please open a case: my budget is 50000 and the fridge is noisy',
    'New case: draft a message to the landlord about the leak',
    'Start a case for the flight refund',
  ])('an explicit request to open a case is clear whatever else it names: %s', (text) => {
    expect(intentOf(text, false)).toBe('open_case');
    // In a thread that already has a case the request is still read as itself, not as a choice.
    expect(intentOf(text, true)).toBe('open_case');
  });

  // The landing page's one sentence: a problem, a repair quote, a new price and the budget.
  // With no case yet, it opens one; the figures become the case's form cards.
  it.each([
    'Our washing machine stopped draining. The repair shop quoted ₹6,500 to replace the drain pump. A new front-loader costs ₹32,000. My budget this month is ₹40,000.',
    'The fridge stopped cooling. Repair quote 4500, a new one is 32000, my budget is 40000.',
    'My geyser is leaking and my budget is 20000',
  ])('a problem described with its figures and a budget opens a case: %s', (text) => {
    expect(intentOf(text, false)).toBe('open_case');
  });

  it('a budget alone in a thread with a case still sets the budget', () => {
    expect(intentOf('My budget this month is ₹40,000.', true)).toBe('set_envelope');
  });

  it('a quote needs a case and a figure', () => {
    expect(intentOf('repair quote 240', false)).not.toBe('add_quote');
    expect(intentOf('the quote looks fine', true)).not.toBe('add_quote');
  });

  it('attachments always open a case from the file', () => {
    expect(intentOf('anything', true, true)).toBe('open_case_from_attachment');
  });

  it.each(['yes', 'Go ahead.', 'buy it', 'approve', 'send it!', 'book it'])('"%s" approves nothing', (text) => {
    const result = resolveIntentByRules({ text, slots: [], hasAttachments: false, threadHasCase: true });
    expect(result.intent).toBeNull();
    expect(result.approvalWords).toBe(true);
  });

  it('an unclear message ranks its candidates', () => {
    const result = resolveIntentByRules({ text: 'compare and decide', slots: [], hasAttachments: false, threadHasCase: true });
    expect(result.intent).toBeNull();
    expect(result.ranked).toEqual(expect.arrayContaining(['show_compare', 'decide']));
  });
});

describe('choiceIntents', () => {
  it('fills up to four distinct intents', () => {
    expect(choiceIntents([], false)).toEqual(['open_case', 'show_today', 'help']);
    expect(choiceIntents(['decide', 'show_compare'], true)).toEqual(['decide', 'show_compare', 'show_plan_impact']);
    expect(choiceIntents(['watch', 'decide', 'show_receipt', 'help', 'show_today'], true)).toHaveLength(4);
  });
});

describe('caseTemplateFor', () => {
  it.each([
    ['my phone subscription renews soon', 'home', 'renew_or_cancel'],
    ['I was charged twice, want a refund', 'home', 'recover_money'],
    ['planning a trip, flight and hotel', 'home', 'book_or_hold'],
    ['the fridge is broken', 'shopping', 'repair_or_replace'],
    ['should I buy a new laptop', 'home', 'buy_or_wait'],
    ['something about the garden', 'home', 'repair_or_replace'],
    ['something about school', 'education', 'review_judgement'],
  ])('%s in %s opens %s', (text, ws, expected) => {
    expect(caseTemplateFor(text, ws)).toBe(expected);
  });
});

describe('caseObjectiveFrom', () => {
  it.each([
    ['Open a case: Washing machine stopped spinning. Repair or replace?', 'Washing machine stopped spinning. Repair or replace?'],
    ['please open a new case - fridge is noisy', 'fridge is noisy'],
    ['New case: Netflix renews on 3 Jan', 'Netflix renews on 3 Jan'],
    ['Start a case for the flight refund', 'the flight refund'],
    ['My washing machine drum is noisy', 'My washing machine drum is noisy'],
  ])('%s -> %s', (text, expected) => {
    expect(caseObjectiveFrom(text)).toBe(expected);
  });

  it('keeps the whole message when the request is all there is', () => {
    expect(caseObjectiveFrom('Open a case')).toBe('Open a case');
  });
});
