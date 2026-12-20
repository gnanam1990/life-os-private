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
  /** The money the owner says is available, written after a word such as "budget". */
  budget: { value: string; currency: string | null } | null;
  /** The thing the owner names ("Washing machine", "LG fridge"), for an offer's Item field. */
  item: string | null;
  /** The shop on a typed invoice, bill or quote ("Invoice from Sample Appliance Service ..."). */
  vendor?: string | null;
  /** The date written on that paper ("dated 20 December 2026"), an ISO date. */
  issued?: string | null;
  /** The work it names ("drain pump replacement"), for the quote's Includes field. */
  includes?: string | null;
}

// Words that end an item phrase: verbs and joining words after the thing ("stopped", "is",
// "for"), and pronouns that stand for it ("new one", "replace it").
const ITEM_STOP = new Set([
  'is', 'are', 'was', 'were', 'has', 'have', 'had', 'will', 'can', 'should', 'would', 'could', 'does', 'do', 'did',
  'stopped', 'stops', 'broke', 'broken', 'keeps', 'kept', 'makes', 'making', 'made', 'needs', 'need', 'started', 'starts',
  "won't", 'wont', "doesn't", 'doesnt', "isn't", 'isnt', "can't", 'cannot', 'not', 'died', 'failed', 'fails', 'leaks',
  'leaking', 'sounds', 'smells', 'shows', 'gives', 'and', 'or', 'but', 'with', 'for', 'to', 'at', 'in', 'on', 'of', 'from',
  'that', 'which', 'quote', 'quoted', 'costs', 'cost', 'repair', 'replace', 'one', 'it', 'them', 'this', 'now', 'today',
  'just', 'again', 'also', 'after', 'since', 'because', 'so', 'then', 'if', 'when', 'please',
]);
// A message that starts with one of these does not start with the thing it is about.
const NOT_AN_ITEM_START = new Set([
  'should', 'can', 'could', 'would', 'will', 'is', 'are', 'do', 'does', 'did', 'what', 'which', 'how', 'when', 'where',
  'why', 'who', 'i', "i'm", 'im', 'we', 'you', 'it', 'this', 'that', 'repair', 'replace', 'buy', 'add', 'open', 'new',
  'start', 'set', 'help', 'please', 'thinking', 'need', 'want', 'get', 'look', 'find', 'compare', 'quote', 'budget',
  'hi', 'hello', 'hey', 'my', 'our', 'your', 'there',
  // A typed invoice or quote starts with the paper, not the thing it is for.
  'invoice', 'bill', 'receipt', 'quotation', 'estimate',
]);
const OWNER_WORDS = new Set(['my', 'our', 'your']);
const ARTICLES = new Set(['the', 'a', 'an']);
const MAX_ITEM_WORDS = 4;

/** Up to four item words from `tokens`, stopping at a stop word, a figure or the end of a clause. */
function itemPhrase(tokens: readonly string[]): string | null {
  const words: string[] = [];
  for (const token of tokens) {
    const ends = /[.,;:!?)]$/.test(token);
    const word = token.replace(/[.,;:!?()"]+/g, '');
    if (words.length === 0 && ARTICLES.has(word.toLowerCase())) continue;
    if (!/^[A-Za-z][A-Za-z0-9-]*$/.test(word) || ITEM_STOP.has(word.toLowerCase())) break;
    words.push(word);
    if (ends || words.length === MAX_ITEM_WORDS) break;
  }
  return words.length > 0 ? words.join(' ') : null;
}

/**
 * The thing the owner's message is about, read by code: the words after "my", "our" or "a new",
 * else the words a message starts with when it starts with a thing ("Washing machine stopped
 * spinning"). Null when it cannot be read for sure; the owner types it. Pure.
 */
export function itemOf(text: string): string | null {
  // "Open a case: ..." and the like: the item is in the words after the request.
  const body = text.replace(/^[^:]*\bcase\b[^:]*:\s*/i, '').trim();
  const tokens = body.split(/\s+/).filter((t) => t.length > 0);
  for (const [i, token] of tokens.entries()) {
    const lower = token.toLowerCase();
    const afterNew = lower === 'new' && i > 0 && ARTICLES.has(tokens[i - 1]?.toLowerCase() ?? '');
    if (OWNER_WORDS.has(lower) || afterNew) {
      const phrase = itemPhrase(tokens.slice(i + 1));
      if (phrase !== null) return phrase;
    }
  }
  const first = tokens[0]?.replace(/[.,;:!?()"]+/g, '').toLowerCase();
  if (first === undefined || NOT_AN_ITEM_START.has(first)) return null;
  return itemPhrase(tokens);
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
const BUDGET_WORDS = /\b(budget|envelope|money available|can spend|have to spend|afford)\b/gi;
const LOOK_BACK = 30;

function lastIndex(pattern: RegExp, text: string): number {
  let last = -1;
  for (const m of text.matchAll(pattern)) last = m.index ?? last;
  return last;
}

// A typed invoice, bill or quote for a repair: its figure is what the repair cost, even when the
// work it names is a part "replacement" (acceptance 0.1.0). "New" or "buy" still mean a new one.
const PAPER_START = /^\s*(?:(?:a|an|the|my|our)\s+)?(?:repair\s+|service\s+)?(?:invoice|bill|receipt|quote|quotation|estimate)\b/i;
const PAPER_FROM = /\b(?:invoice|bill|receipt|quote|quotation|estimate)\s+from\s+[A-Z]/;
const NEW_ONE_WORDS = /\b(new|buy|buying)\b/gi;
const TOTAL_WORDS = /\b(total|amount|due|grand total|balance)\b/gi;

/** True when the message is a typed invoice, bill or quote rather than a question about one. */
export function isTypedPaper(text: string): boolean {
  return PAPER_START.test(text) || PAPER_FROM.test(text);
}

/** Figures the owner gave for repairing and for replacing, told apart by the nearest word before each. Pure. */
export function caseFigures(text: string): { repair: Amount | null; replace: Amount | null; budget: Amount | null } {
  let repair: Amount | null = null;
  let replace: Amount | null = null;
  let budget: Amount | null = null;
  const paper = isTypedPaper(text);
  for (const slot of extractSlots(text)) {
    if (slot.kind !== 'amount' && slot.kind !== 'number') continue;
    const before = text.slice(Math.max(0, slot.start - LOOK_BACK), slot.start);
    const r = paper ? Math.max(lastIndex(REPAIR_WORDS, before), lastIndex(TOTAL_WORDS, before)) : lastIndex(REPAIR_WORDS, before);
    const n = lastIndex(paper ? NEW_ONE_WORDS : REPLACE_WORDS, before);
    const b = lastIndex(BUDGET_WORDS, before);
    // On a typed paper an unlabelled figure is its own amount: "compressor replacement 4,200 INR".
    if (r < 0 && n < 0 && b < 0 && !(paper && slot.kind === 'amount')) continue;
    const amount = amountOf(text, slot);
    if (amount === null) continue;
    // The nearest word before the figure says what it is.
    if (b > r && b > n) budget ??= amount;
    else if (n > r) replace ??= amount;
    else repair ??= amount;
  }
  return { repair, replace, budget };
}

/** The shop named after "from" on a typed paper: capitalised words, up to five. */
function vendorOf(text: string): string | null {
  if (!isTypedPaper(text)) return null;
  const m = /\bfrom\s+((?:[A-Z][\w&'.-]*)(?:\s+(?:&\s+)?[A-Z][\w&'.-]*){0,4})/.exec(text);
  return m?.[1] !== undefined ? m[1].replace(/[.,;:]+$/, '') : null;
}

/** The date written after "dated", "issued" or "on" on a typed paper. */
function issuedOf(text: string, today: string): string | null {
  if (!isTypedPaper(text)) return null;
  const m = /\b(?:dated|issued(?:\s+on)?|invoice date)\s+(\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Za-z]{3,9}\.?(?:\s+\d{4})?|[A-Za-z]{3,9}\.?\s+\d{1,2}(?:,?\s+\d{4})?)/i.exec(text);
  return m?.[1] !== undefined ? readDate(m[1], today) : null;
}

/** The work a typed paper names after its colon: "...: drain pump replacement, total 6500". */
function includesOf(text: string): string | null {
  if (!isTypedPaper(text)) return null;
  const m = /:\s*([^,;:.]*?[A-Za-z][^,;:.]*?)\s*(?:\d|[,;.]|\btotal\b|$)/i.exec(text);
  const words = m?.[1]?.trim().replace(/\s+(?:for|of|at|is|was)$/i, '') ?? '';
  return words.length > 0 && !/^(?:total|amount)\b/i.test(words) && /[a-z]/i.test(words) ? words : null;
}

/** The first amount and the first date in the owner's text, as code reads them. Pure. */
export function formPrefill(text: string, today: string): FormPrefill {
  const slots = extractSlots(text);
  const amountSlot = slots.find((s) => s.kind === 'amount');
  const first = amountSlot !== undefined ? amountOf(text, amountSlot) : null;
  const figures = caseFigures(text);
  const issued = issuedOf(text, today);
  // The date on an invoice is when it was written, not the day a quote or refund ends.
  const dateSlot = slots.find((s) => s.kind === 'date' && (issued === null || readDate(s.value, today) !== issued));
  return {
    // A message that names a repair figure gives the quote form that one.
    amount: figures.repair ?? first,
    date: dateSlot !== undefined ? readDate(dateSlot.value, today) : null,
    offer: figures.replace,
    budget: figures.budget,
    item: itemOf(text),
    vendor: vendorOf(text),
    issued,
    includes: includesOf(text),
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
