import { extractSlots, type Slot } from './slots.js';

// Values for a form card, read by code from the owner's own message (CHAT-UI 3.4). They are
// owner-entered: the form shows them filled in, the owner checks them and saves. A value that
// cannot be read for sure (an ambiguous date, an impossible day) is left for the owner to type.

export interface FormPrefill {
  /** A decimal string such as "1240.50", and the currency the owner wrote, if any: the figure
   *  written after a repair word when there is one, else the first amount. */
  amount: { value: string; currency: string | null } | null;
  /** An ISO date, yyyy-mm-dd. */
  date: string | null;
  /** The figure for buying a new one, written after a word such as "new" or "replace". */
  offer: { value: string; currency: string | null } | null;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const CURRENCY_BY_MARK: Readonly<Record<string, string>> = {
  $: 'USD', '€': 'EUR', '£': 'GBP', '₹': 'INR', '¥': 'JPY',
  usd: 'USD', eur: 'EUR', gbp: 'GBP', inr: 'INR', jpy: 'JPY', cad: 'CAD', aud: 'AUD', chf: 'CHF', sgd: 'SGD', aed: 'AED',
  rs: 'INR', rupee: 'INR', rupees: 'INR', dollar: 'USD', dollars: 'USD', euro: 'EUR', euros: 'EUR', pound: 'GBP', pounds: 'GBP',
};

function readAmount(raw: string): FormPrefill['amount'] {
  const number = /\d[\d,]*(?:\.\d+)?/.exec(raw)?.[0];
  if (number === undefined) return null;
  const value = number.replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return null;
  const mark = /[$€£₹¥]/.exec(raw)?.[0] ?? /[a-z]+/i.exec(raw.replace(/\d[\d,.]*/g, ' '))?.[0]?.toLowerCase();
  return { value, currency: mark !== undefined ? (CURRENCY_BY_MARK[mark] ?? null) : null };
}

const pad = (n: number): string => String(n).padStart(2, '0');

function validDay(year: number, month: number, day: number): boolean {
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

function readDate(raw: string, today: string): string | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (iso !== null) return validDay(Number(iso[1]), Number(iso[2]), Number(iso[3])) ? raw : null;
  const monthIndex = MONTHS.findIndex((m) => new RegExp(`\\b${m}`, 'i').test(raw));
  if (monthIndex === -1) return null; // 03/04/2027 and the like are ambiguous
  const numbers = [...raw.matchAll(/\d+/g)].map((m) => Number(m[0]));
  const day = numbers.find((n) => n >= 1 && n <= 31);
  if (day === undefined) return null;
  const month = monthIndex + 1;
  const written = numbers.find((n) => n >= 1000);
  let year = written ?? Number(today.slice(0, 4));
  if (written === undefined && `${year}-${pad(month)}-${pad(day)}` < today) year += 1;
  return validDay(year, month, day) ? `${year}-${pad(month)}-${pad(day)}` : null;
}

type Amount = NonNullable<FormPrefill['amount']>;

function amountOf(text: string, slot: Slot): Amount | null {
  // The slot itself is the figure; the few characters around it carry a currency word or code.
  const around = text.slice(Math.max(0, slot.start - 4), slot.end + 9);
  return readAmount(currencyContext(slot.value, around));
}

// The word written just before a figure says what it is: "repair quote 4500", "new one 32000".
const REPAIR_WORDS = /\b(repair|repairs|repairing|fix|fixing|quote|quoted|service)\b/gi;
const REPLACE_WORDS = /\b(new|replace|replacement|replacing|buy|buying)\b/gi;
const LOOK_BACK = 30;

function lastIndex(pattern: RegExp, text: string): number {
  let last = -1;
  for (const m of text.matchAll(pattern)) last = m.index ?? last;
  return last;
}

/** Figures the owner gave for repairing and for replacing, told apart by the nearest word before each. Pure. */
export function caseFigures(text: string): { repair: Amount | null; replace: Amount | null } {
  let repair: Amount | null = null;
  let replace: Amount | null = null;
  for (const slot of extractSlots(text)) {
    if (slot.kind !== 'amount' && slot.kind !== 'number') continue;
    const before = text.slice(Math.max(0, slot.start - LOOK_BACK), slot.start);
    const r = lastIndex(REPAIR_WORDS, before);
    const n = lastIndex(REPLACE_WORDS, before);
    if (r < 0 && n < 0) continue;
    const amount = amountOf(text, slot);
    if (amount === null) continue;
    if (r > n) repair ??= amount;
    else replace ??= amount;
  }
  return { repair, replace };
}

/** The first amount and the first date in the owner's text, as code reads them. Pure. */
export function formPrefill(text: string, today: string): FormPrefill {
  const slots = extractSlots(text);
  const amountSlot = slots.find((s) => s.kind === 'amount');
  const first = amountSlot !== undefined ? amountOf(text, amountSlot) : null;
  const figures = caseFigures(text);
  const dateSlot = slots.find((s) => s.kind === 'date');
  return {
    // A message that names a repair figure gives the quote form that one.
    amount: figures.repair ?? first,
    date: dateSlot !== undefined ? readDate(dateSlot.value, today) : null,
    offer: figures.replace,
  };
}

// A slot from "quote 240" holds only "240"; "180 EUR" holds the code too. Keep the slot, plus a
// currency mark written right next to it.
function currencyContext(slot: string, around: string): string {
  if (/[$€£₹¥]|[a-z]/i.test(slot)) return slot;
  const i = around.indexOf(slot);
  const after = /^\s?([a-z]{2,7}|[$€£₹¥])/i.exec(around.slice(i + slot.length))?.[1];
  const before = /([$€£₹¥]|\b[a-z]{2,3}\.?)\s?$/i.exec(around.slice(0, i))?.[1];
  const mark = [after, before].find((m) => m !== undefined && (CURRENCY_BY_MARK[m.toLowerCase().replace('.', '')] !== undefined));
  return mark !== undefined ? `${mark.replace('.', '')} ${slot}` : slot;
}
