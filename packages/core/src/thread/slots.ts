// Slot extraction and the slot masker for the chat thread (docs/design/CHAT-UI.md 3.4,
// D-read-message). Code finds every value in the owner's text (amounts, dates, model numbers,
// URLs, emails, long numbers and any other figure) and replaces each with a token "[slot_n]"
// before any model sees the text. The model can only answer with those tokens; code maps them
// back to the values it extracted, so no amount ever reaches or leaves a model.

export type SlotKind = 'url' | 'email' | 'date' | 'amount' | 'long_number' | 'model_number' | 'number';

export interface Slot {
  kind: SlotKind;
  value: string;
  start: number;
  end: number;
}

export interface MaskedSlot {
  token: string;
  kind: SlotKind;
  value: string;
}

export interface MaskedText {
  masked: string;
  slots: MaskedSlot[];
}

// The contract's SlotTokenSchema allows slot_1 to slot_99.
export const MAX_SLOTS = 99;
const OVERFLOW_TOKEN = '[more]';

const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const CURRENCY_CODE = '(?:USD|EUR|GBP|INR|JPY|CAD|AUD|CHF|SGD|AED|Rs\\.?)';
const CURRENCY_WORD = '(?:rupees?|dollars?|euros?|pounds?|bucks|k)';
const NUMBER = '\\d[\\d,]*(?:\\.\\d+)?';
// Words after which a bare number is money: "quote 240", "budget of 5000", "paid 1,200".
const MONEY_LEAD = '(?:quote[ds]?|quoted|price[ds]?|cost[s]?|budget|paid|pay|costs|spend|spent|for|at|about|around|under|over|below|above|max(?:imum)?|fee|bill)';

// Ordered: earlier kinds claim their characters first.
const PATTERNS: readonly { kind: SlotKind; pattern: RegExp; group?: number }[] = [
  { kind: 'url', pattern: /\b(?:[a-z][a-z0-9+.-]*:\/\/|www\.)[^\s]+/gi },
  { kind: 'email', pattern: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g },
  { kind: 'date', pattern: /\b\d{4}-\d{2}-\d{2}\b/g },
  { kind: 'date', pattern: /\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/g },
  { kind: 'date', pattern: new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b(?:,?\\s+\\d{4})?`, 'gi') },
  { kind: 'date', pattern: new RegExp(`\\b${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s+\\d{4})?`, 'gi') },
  { kind: 'amount', pattern: new RegExp(`[$€£₹¥]\\s?${NUMBER}`, 'g') },
  { kind: 'amount', pattern: new RegExp(`\\b${CURRENCY_CODE}\\s?${NUMBER}`, 'gi') },
  { kind: 'amount', pattern: new RegExp(`\\b${NUMBER}\\s?(?:${CURRENCY_CODE}|${CURRENCY_WORD})\\b`, 'gi') },
  { kind: 'amount', pattern: new RegExp(`\\b${MONEY_LEAD}\\s+(?:of\\s+|is\\s+|was\\s+)?(${NUMBER})\\b`, 'gi'), group: 1 },
  { kind: 'long_number', pattern: /\b\d(?:[ -]?\d){7,18}\b/g },
  { kind: 'model_number', pattern: /\b(?=[A-Za-z0-9-]*\d)(?=[A-Za-z0-9-]*[A-Za-z])[A-Za-z0-9][A-Za-z0-9-]{3,}\b/g },
  { kind: 'number', pattern: /\d+(?:[.,]\d+)*/g },
];

function overlaps(taken: readonly Slot[], start: number, end: number): boolean {
  return taken.some((s) => start < s.end && end > s.start);
}

/** Every value in the text, in reading order, without overlaps. Pure. */
export function extractSlots(text: string): Slot[] {
  const taken: Slot[] = [];
  for (const { kind, pattern, group } of PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const whole = match[0];
      const value = group !== undefined ? (match[group] ?? whole) : whole;
      const offset = group !== undefined ? whole.lastIndexOf(value) : 0;
      const start = (match.index ?? 0) + offset;
      const end = start + value.length;
      if (value.length === 0 || overlaps(taken, start, end)) continue;
      taken.push({ kind, value, start, end });
    }
  }
  return taken.sort((a, b) => a.start - b.start);
}

/**
 * Replace every extracted value with "[slot_n]". The masked text holds no digit outside the
 * tokens. Equal values share one token so the model cannot tell them apart by position only.
 */
export function maskSlots(text: string): MaskedText {
  const found = extractSlots(text);
  const slots: MaskedSlot[] = [];
  const tokenByValue = new Map<string, string>();
  let masked = '';
  let cursor = 0;
  for (const slot of found) {
    masked += text.slice(cursor, slot.start);
    let token = tokenByValue.get(`${slot.kind}:${slot.value}`);
    if (token === undefined) {
      if (slots.length >= MAX_SLOTS) {
        token = OVERFLOW_TOKEN;
      } else {
        token = `[slot_${slots.length + 1}]`;
        slots.push({ token, kind: slot.kind, value: slot.value });
      }
      tokenByValue.set(`${slot.kind}:${slot.value}`, token);
    }
    masked += token;
    cursor = slot.end;
  }
  masked += text.slice(cursor);
  return { masked, slots };
}

/** The value code extracted for a token, or null when the token is unknown. */
export function valueForToken(slots: readonly MaskedSlot[], token: string): MaskedSlot | null {
  return slots.find((s) => s.token === token) ?? null;
}
