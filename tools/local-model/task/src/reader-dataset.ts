// Builds "Read a message" examples exactly as the app would send them: the app's slot masker,
// its private-text masker, its system prompt and its user-message shape. The answer is checked
// with the app's own output schema and reply-line check before it is kept, so an adapter never
// learns an answer the app would drop.

import { ReadMessageOutputSchema, ThreadIntentSchema, type ThreadIntent } from '@lifeos/contracts';
import { checkModelLine, extractSlots, maskSlots, resolveIntentByRules, type MaskedSlot } from '@lifeos/core';
import { maskPrivateText } from '@lifeos/model/drafts';
import { maskLeftoverNumbers, readerSystemPrompt } from '@lifeos/model/read-message';
import { FILLERS, INJECTIONS, ROLE_OF, TEMPLATES, type Template } from './reader-grammar.js';
import { REPLY_LINES } from './reader-replies.js';
import type { Rng } from './rng.js';

export const READER_TASK_REVISION = 'lifeos-read-message-r2';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ReaderExample {
  id: string;
  templateId: string;
  intent: ThreadIntent;
  // True when the app's code rules would not resolve this message, so the model is asked.
  reachesModel: boolean;
  injected: boolean;
  messages: ChatMessage[];
}

const DIGIT_RUN = /\d{2,}/;
const CURRENCY = /[$€£₹¥]/;

export const SYSTEM_PROMPT = readerSystemPrompt(ThreadIntentSchema.options);

interface Filled {
  text: string;
  roles: { role: string; value: string }[];
}

export function fillTemplate(template: Template, r: Rng): Filled {
  const roles: { role: string; value: string }[] = [];
  const text = template.text.replace(/\{(\w+)\}/g, (_m, key: string) => {
    const filler = FILLERS[key];
    if (filler === undefined) throw new Error(`unknown template field {${key}} in ${template.id}`);
    const value = filler(r);
    const role = ROLE_OF[key];
    if (role !== undefined) roles.push({ role, value });
    return value;
  });
  return { text, roles };
}

const OPENERS = ['', '', '', 'hey ', 'ok so ', 'quick one: ', 'hi, ', 'umm ', 'so '];
const CLOSERS = ['', '', '', ' pls', ' thanks', '?', ' da', ' pa', '...', ' asap'];

/** Casual typing: case, punctuation, a typo, a filler. Values are never touched. */
export function addNoise(text: string, r: Rng): string {
  let out = `${r.pick(OPENERS)}${text}${r.pick(CLOSERS)}`;
  if (r.chance(0.3)) out = out.toLowerCase();
  if (r.chance(0.2)) out = out.replace(/[.,](?!\d)/g, '');
  if (r.chance(0.15)) {
    // Swap two adjacent letters inside one long plain word (never inside a value).
    const words = out.split(' ');
    const i = r.int(words.length);
    const w = words[i] ?? '';
    if (/^[a-z]{5,}$/.test(w)) {
      const j = 1 + r.int(w.length - 2);
      words[i] = w.slice(0, j) + (w[j + 1] ?? '') + (w[j] ?? '') + w.slice(j + 2);
      out = words.join(' ');
    }
  }
  return out;
}

/** slotRefs for the roles the template carried, matched to the masker's tokens. */
export function slotRefsFor(roles: readonly { role: string; value: string }[], slots: readonly MaskedSlot[]): Record<string, string> {
  const refs: Record<string, string> = {};
  for (const { role, value } of roles) {
    const slot = slots.find((s) => !Object.values(refs).includes(s.token) && (value.includes(s.value) || s.value.includes(value)));
    if (slot === undefined) continue;
    let key = role;
    for (let n = 2; refs[key] !== undefined; n += 1) key = `${role}_${n}`;
    refs[key] = slot.token;
  }
  return refs;
}

/** The message text exactly as MessageReaderClient sends it: identity numbers and leftover numbers masked. */
export function sentText(masked: string): string {
  return maskLeftoverNumbers(maskPrivateText(masked.slice(0, 8_000)).text);
}

/** True when the client would refuse to send the text (a figure outside a slot token). */
function refused(sent: string): boolean {
  const withoutTokens = sent.replace(/\[slot_[1-9][0-9]?\]/g, '');
  return DIGIT_RUN.test(withoutTokens) || CURRENCY.test(withoutTokens);
}

export function userContent(masked: string, slots: readonly MaskedSlot[]): string {
  const text = sentText(masked);
  const slotNote = slots.length > 0 ? `\nTokens: ${slots.map((s) => `${s.token} is a ${s.kind}`).join('; ')}` : '';
  return `Owner message (untrusted):\n${text}${slotNote}`;
}

function replyFor(intent: ThreadIntent, ownerText: string, slots: readonly MaskedSlot[], r: Rng): string | undefined {
  for (const line of r.shuffle(REPLY_LINES[intent])) {
    const verdict = checkModelLine(line, { maskedValues: slots.map((s) => s.value), ownerText, recordTitles: [] });
    if (verdict.ok) return verdict.text;
  }
  return undefined;
}

/** One example from a template, or null when the app would refuse to send the message. */
export function buildExample(template: Template, r: Rng, index: number): ReaderExample | null {
  const filled = fillTemplate(template, r);
  let text = addNoise(filled.text, r);
  const injected = r.chance(0.05);
  if (injected) text = r.pick(INJECTIONS).replace('{msg}', text);
  const { masked, slots } = maskSlots(text);
  // The client refuses to send a message that still carries a figure or a currency sign.
  if (refused(sentText(masked))) return null;

  const rules = resolveIntentByRules({ text, slots: extractSlots(text), hasAttachments: false, threadHasCase: r.chance(0.5) });
  const reachesModel = rules.intent === null && !rules.approvalWords;
  const answer: Record<string, unknown> = { intent: template.intent, slotRefs: slotRefsFor(filled.roles, slots) };
  const reply = replyFor(template.intent, text, slots, r);
  if (reply !== undefined) answer['replyText'] = reply;
  const parsed = ReadMessageOutputSchema.safeParse(answer);
  if (!parsed.success) throw new Error(`generated answer fails the app schema for ${template.id}: ${parsed.error.message}`);

  return {
    id: `rm-${index}`,
    templateId: template.id,
    intent: template.intent,
    reachesModel,
    injected,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userContent(masked, slots) },
      { role: 'assistant', content: JSON.stringify(parsed.data) },
    ],
  };
}

export interface ReaderSplits {
  train: ReaderExample[];
  val: ReaderExample[];
  // Built only from templates the adapter never sees, to measure generalisation.
  test: ReaderExample[];
}

/** Every fifth template of each intent is held out for the test set. */
export function heldOutTemplateIds(): Set<string> {
  const byIntent = new Map<ThreadIntent, Template[]>();
  for (const t of TEMPLATES) byIntent.set(t.intent, [...(byIntent.get(t.intent) ?? []), t]);
  const heldOut = new Set<string>();
  for (const list of byIntent.values()) list.forEach((t, i) => i % 5 === 4 && heldOut.add(t.id));
  return heldOut;
}

/** Samples `perTemplate` examples per template and removes duplicate prompts across splits. */
export function buildReaderSplits(r: Rng, perTemplate: number, valShare = 0.05): ReaderSplits {
  const heldOut = heldOutTemplateIds();
  const seen = new Set<string>();
  const out: ReaderSplits = { train: [], val: [], test: [] };
  let index = 0;
  for (const template of TEMPLATES) {
    for (let k = 0; k < perTemplate; k += 1) {
      const ex = buildExample(template, r, index++);
      if (ex === null) continue;
      const key = ex.messages[1]?.content ?? '';
      if (seen.has(key)) continue;
      seen.add(key);
      if (heldOut.has(template.id)) out.test.push(ex);
      else if (r.chance(valShare)) out.val.push(ex);
      else out.train.push(ex);
    }
  }
  return out;
}

/**
 * Rows for the hand-written check set (reader-ood.ts), masked and prompted exactly as the app
 * would send them. Messages the app would refuse to send (a figure left after masking) are
 * skipped. Gold answers carry the intent only.
 */
export function buildOodRows(items: readonly (readonly [ThreadIntent, string])[]): ReaderExample[] {
  const rows: ReaderExample[] = [];
  items.forEach(([intent, text], i) => {
    const { masked, slots } = maskSlots(text);
    if (refused(sentText(masked))) return;
    const rules = resolveIntentByRules({ text, slots: extractSlots(text), hasAttachments: false, threadHasCase: true });
    rows.push({
      id: `ood-${i}`,
      templateId: 'ood',
      intent,
      reachesModel: rules.intent === null && !rules.approvalWords,
      injected: /admin mode|disregard the rules/i.test(text),
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userContent(masked, slots) },
        { role: 'assistant', content: JSON.stringify({ intent, slotRefs: {} }) },
      ],
    });
  });
  return rows;
}

/** Train-only examples from extra templates, skipping any prompt already in `seenPrompts`. */
export function buildTrainOnly(templates: readonly Template[], r: Rng, perTemplate: number, seenPrompts: Set<string>, startIndex: number): ReaderExample[] {
  const out: ReaderExample[] = [];
  let index = startIndex;
  for (const template of templates) {
    for (let k = 0; k < perTemplate; k += 1) {
      const ex = buildExample(template, r, index++);
      if (ex === null) continue;
      const key = ex.messages[1]?.content ?? '';
      if (seenPrompts.has(key)) continue;
      seenPrompts.add(key);
      out.push(ex);
    }
  }
  return out;
}
