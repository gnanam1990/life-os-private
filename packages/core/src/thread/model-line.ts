import { ModelLineTextSchema } from '@lifeos/contracts';
import { deepScanForLeaks } from '../case-description/case-description.js';

// The check every model-written reply line passes before it is stored (D-reply-prose). On any
// failure the caller stores the code line `fallbackKey` instead. A model line never carries an
// amount, price, date of money, name or account detail, and never claims that anything was
// sent, bought, booked or approved.

export interface ModelLineContext {
  // Values the slot masker took out of the owner's text.
  maskedValues: readonly string[];
  // The owner's own words, used to find likely names (capitalised words inside a sentence).
  ownerText: string;
  // Titles and names of the records the reply refers to (thread title, case objective, workspace).
  recordTitles: readonly string[];
}

export type ModelLineVerdict = { ok: true; text: string } | { ok: false; reason: string };

// Same pattern the OpenUI validator uses for amounts.
const AMOUNT_PATTERN =
  /[$€£₹¥]\s?\d|\b\d+\.\d{2}\b|\b\d[\d,]*\s?(USD|EUR|GBP|INR|JPY|CAD|AUD|CHF|SGD|AED)\b|\b(USD|EUR|GBP|INR|JPY|CAD|AUD|CHF|SGD|AED)\s?\d[\d,]*\b/i;
const MONEY_WORDS = /\b(rupees?|dollars?|euros?|pounds?|bucks|cents?|paise|usd|inr|eur|gbp|jpy|lakhs?|crores?|grand)\b/i;
const NUMBER_WORDS = /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|thousand|million|billion|half)\b/i;
const CLAIMS = /\b(sent|send(ing)?|bought|buy(ing)?|purchased|ordered|booked|book(ing)?|paid|pay(ing)?|approved|approve|confirmed|transferred|cancell?ed)\b/i;
const SECRETS = /\b(password|passcode|pin|otp|iban|account number|card number|cvv|ifsc|sort code|routing)\b/i;

const SENTENCE_START = /(^|[.!?]\s+|\n)$/;

/** Capitalised words that are not the first word of a sentence: likely names. */
export function likelyNames(text: string): string[] {
  const names = new Set<string>();
  for (const match of text.matchAll(/\b[A-Z][a-zA-Z'’-]{1,}\b/g)) {
    const word = match[0];
    const before = text.slice(0, match.index ?? 0);
    if (word === 'I' || SENTENCE_START.test(before)) continue;
    names.add(word.toLowerCase());
  }
  return [...names];
}

function containsWord(haystack: string, needle: string): boolean {
  const n = needle.trim().toLowerCase();
  if (n.length < 2) return false;
  const escaped = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'i').test(haystack.toLowerCase());
}

export function checkModelLine(raw: unknown, context: ModelLineContext): ModelLineVerdict {
  if (typeof raw !== 'string') return { ok: false, reason: 'not text' };
  const text = raw.trim().replace(/\s+/g, ' ');
  const contract = ModelLineTextSchema.safeParse(text);
  if (!contract.success) return { ok: false, reason: 'contract' };
  if (deepScanForLeaks({ replyText: text }).length > 0) return { ok: false, reason: 'leak scan' };
  if (AMOUNT_PATTERN.test(text)) return { ok: false, reason: 'amount' };
  if (MONEY_WORDS.test(text) || NUMBER_WORDS.test(text)) return { ok: false, reason: 'money or number word' };
  if (CLAIMS.test(text)) return { ok: false, reason: 'claim' };
  if (SECRETS.test(text)) return { ok: false, reason: 'account detail' };
  if (/\[slot_|\[more\]|\[masked/i.test(text)) return { ok: false, reason: 'token' };
  for (const value of context.maskedValues) {
    if (containsWord(text, value)) return { ok: false, reason: 'masked value' };
  }
  for (const title of context.recordTitles) {
    if (title.trim().length >= 4 && containsWord(text, title)) return { ok: false, reason: 'record title' };
  }
  for (const name of likelyNames(context.ownerText)) {
    if (containsWord(text, name)) return { ok: false, reason: 'name' };
  }
  // A name the owner did not type can still be capitalised by the model mid-sentence.
  if (likelyNames(text).length > 0) return { ok: false, reason: 'name' };
  return { ok: true, text };
}
