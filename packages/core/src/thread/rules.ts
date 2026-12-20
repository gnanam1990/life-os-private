import type { ThreadIntent } from '@lifeos/contracts';
import type { Slot } from './slots.js';

// Code rules that read a typed owner message (docs/design/CHAT-UI.md 3.4, step 2). Keywords,
// the values code extracted and the thread state score each intent. A message is "clear" only
// when one intent leads by a margin; otherwise the caller asks the "Read a message" call (when
// the workspace route allows text) or shows a choices part. Pure and table-tested.

export interface RuleInput {
  text: string;
  slots: readonly Slot[];
  hasAttachments: boolean;
  threadHasCase: boolean;
}

export interface RuleResult {
  intent: ThreadIntent | null;
  // Most likely first; every intent with a positive score.
  ranked: ThreadIntent[];
  // The owner typed an approval word ("yes", "go ahead", "buy it"). Typed text approves nothing.
  approvalWords: boolean;
}

interface Rule {
  intent: ThreadIntent;
  pattern: RegExp;
  weight: number;
  needsCase?: boolean;
  withoutCase?: boolean;
  needsSlot?: Slot['kind'][];
}

const RULES: readonly Rule[] = [
  { intent: 'help', pattern: /^\s*(help|\?+|what can (you|i) do( here)?|how does this work)\s*[?.!]*\s*$/i, weight: 5 },
  { intent: 'show_today', pattern: /\b(today|what('?s| is) open|open decisions|what('?s| is) on)\b/i, weight: 3 },
  { intent: 'show_receipt', pattern: /\b(receipts?|what (left|leaves|was shared)|outside calls?|what did you send)\b/i, weight: 3 },
  { intent: 'show_approvals', pattern: /\b(approvals?|waiting for (my )?(approval|sign[- ]?off))\b/i, weight: 3 },
  { intent: 'lookup_prices', pattern: /\b(look ?up|check|find|search|get)\b[^.?!]*\bprices?\b|\bprices? (for|of)\b|\bhow much (is|are|does|do)\b/i, weight: 3 },
  // "The repair shop quoted 6,500" tells what a shop said; it is not a request to find one.
  { intent: 'lookup_repair_shops', pattern: /\brepair (shops?|services?|cent(re|er)s?)\b(?!\s+(quoted|quotes|said|says|told|charged|charges|wants|asked|estimated))|\bwho can (fix|repair)\b|\bnearby repair\b/i, weight: 4 },
  { intent: 'show_compare', pattern: /\b(compare|comparison|offers|side by side)\b/i, weight: 3 },
  { intent: 'set_envelope', pattern: /\b(budget|money available|envelope|i (have|can spend))\b/i, weight: 2, needsSlot: ['amount', 'number'] },
  { intent: 'show_plan_impact', pattern: /\b(plan impact|budget impact|can i afford|afford it|impact on (my )?(budget|plan))\b/i, weight: 3 },
  { intent: 'show_opinions', pattern: /\b(opinions?|advisor|challenger|mirror|what do you think|second opinion)\b/i, weight: 3 },
  { intent: 'decide', pattern: /\b(decide|decision|i('ll| will) (go with|take|choose)|let('s| us) (go with|choose))\b/i, weight: 3 },
  { intent: 'record_outcome', pattern: /\b(outcome|it worked|turned out|how it went|check[- ]?in)\b/i, weight: 3 },
  { intent: 'watch', pattern: /\b(watch|track|alert me|notify me|tell me when|let me know when)\b/i, weight: 3 },
  { intent: 'draft_message', pattern: /\b(draft|write (me )?(a|an)?\s*(message|email|reply|letter|notice|reminder))\b/i, weight: 4 },
  {
    intent: 'question_about_document',
    pattern: /\b(what|when|which|who)\b[^.!]*\b(invoice|receipt|document|bill|warranty)\b|\b(model number|purchase date|amount paid|brand)\b[^.!]*\?/i,
    weight: 3,
  },
  { intent: 'add_quote', pattern: /\bquot(e|ed|es)\b/i, weight: 3, needsCase: true, needsSlot: ['amount', 'number'] },
  { intent: 'add_trip_component', pattern: /\b(flight|hotel|train|stay|ticket|hostel|bus)\b/i, weight: 2, needsCase: true, needsSlot: ['amount', 'date', 'number'] },
  // Asking outright for a new case is read in any thread; a thread that has one says so.
  { intent: 'open_case', pattern: /\b(open (a |another )?(new )?case|new case|start a case)\b/i, weight: 3, needsCase: true },
  {
    intent: 'open_case',
    pattern:
      /\b(open (a |another )?(new )?case|new case|start a case|broken|broke|noisy|stopped working|stopped [a-z]+ing|not working|won'?t (start|turn on)|leak(s|ing)?|repair|fix|replace|should i (buy|get|renew|cancel|book)|thinking (of|about) (buying|getting|booking)|renew(al)?|cancel|refund|money back|subscription|planning a trip)\b/i,
    weight: 3,
    withoutCase: true,
  },
];

const APPROVAL_WORDS =
  /^\s*(?:(?:yes|yeah|yep|ok(?:ay)?|sure|go ahead|do it|approve[ds]?|confirm(?:ed)?|send( it)?|buy( it)?|book( it)?|pay( it)?|order( it)?|proceed|please)\b[\s,.!]*)+$/i;

// The leader must score at least this, and beat the runner-up by this margin.
const MIN_SCORE = 3;
const MIN_MARGIN = 2;

function slotKinds(slots: readonly Slot[]): Set<Slot['kind']> {
  return new Set(slots.map((s) => s.kind));
}

// A message that starts by asking for a case ("Open a case: ...", "New case - ...") says what
// it wants outright; the figures and words after it describe the case, they are not other asks.
const EXPLICIT_OPEN_CASE = /^\s*(?:please\s+)?(?:(?:open|start|create|make)\s+(?:a\s+|another\s+)?(?:new\s+)?case|new\s+case)\b\s*(?:[:,.\-–—]+\s*|for\s+|about\s+|on\s+)?/i;

/** The case's objective from a typed request: the words after an explicit "Open a case:". */
export function caseObjectiveFrom(text: string): string {
  const trimmed = text.trim();
  const match = EXPLICIT_OPEN_CASE.exec(trimmed);
  if (match === null) return trimmed;
  const rest = trimmed.slice(match[0].length).trim();
  return rest.length > 0 ? rest : trimmed;
}

export function resolveIntentByRules(input: RuleInput): RuleResult {
  if (input.hasAttachments) {
    return { intent: 'open_case_from_attachment', ranked: ['open_case_from_attachment'], approvalWords: false };
  }
  if (EXPLICIT_OPEN_CASE.test(input.text)) return { intent: 'open_case', ranked: ['open_case'], approvalWords: false };
  const approvalWords = APPROVAL_WORDS.test(input.text);
  if (approvalWords) return { intent: null, ranked: ['show_approvals'], approvalWords };
  const kinds = slotKinds(input.slots);
  const scores = new Map<ThreadIntent, number>();
  for (const rule of RULES) {
    if (!rule.pattern.test(input.text)) continue;
    if (rule.needsCase === true && !input.threadHasCase) continue;
    if (rule.withoutCase === true && input.threadHasCase) continue;
    let weight = rule.weight;
    if (rule.needsSlot !== undefined) {
      if (!rule.needsSlot.some((k) => kinds.has(k))) continue;
      weight += 1;
    }
    scores.set(rule.intent, (scores.get(rule.intent) ?? 0) + weight);
  }
  // With no case yet, a message that describes a problem opens the case; a budget or plan word
  // in it is one of the case's figures (prefilled on its form card), not a separate ask.
  if (!input.threadHasCase && scores.has('open_case')) {
    scores.delete('set_envelope');
    scores.delete('show_plan_impact');
  }
  // A typed figure with a budget word beats a plain "show the plan" reading.
  if (scores.has('set_envelope') && scores.has('show_plan_impact')) scores.delete('show_plan_impact');
  // Asking for a price lookup also names offers; the lookup is the specific ask.
  if (scores.has('lookup_prices') && scores.has('show_compare')) scores.delete('show_compare');
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]).map(([intent]) => intent);
  const top = ranked[0];
  if (top === undefined) return { intent: null, ranked, approvalWords };
  const topScore = scores.get(top) ?? 0;
  const second = ranked[1] !== undefined ? (scores.get(ranked[1]) ?? 0) : 0;
  const clear = topScore >= MIN_SCORE && topScore - second >= MIN_MARGIN;
  return { intent: clear ? top : null, ranked, approvalWords };
}

/** Intents offered as choices when nothing is clear, before "Something else". */
export function choiceIntents(ranked: readonly ThreadIntent[], threadHasCase: boolean): ThreadIntent[] {
  const fallback: ThreadIntent[] = threadHasCase
    ? ['show_compare', 'show_plan_impact', 'decide']
    : ['open_case', 'show_today', 'help'];
  const picked: ThreadIntent[] = [];
  for (const intent of [...ranked, ...fallback]) {
    if (!picked.includes(intent)) picked.push(intent);
    if (picked.length === 4) break;
  }
  return picked;
}

/** Case template for a typed "open a case" message: keywords first, then the workspace kind. */
export function caseTemplateFor(text: string, workspaceTemplate: string): string {
  if (/\b(renew(al)?|cancel|subscription|membership|plan renews?)\b/i.test(text)) return 'renew_or_cancel';
  if (/\b(refund|money back|charged twice|overcharged|recover)\b/i.test(text)) return 'recover_money';
  if (/\b(flight|hotel|trip|book|booking|holiday|vacation|tickets?)\b/i.test(text)) return 'book_or_hold';
  if (/\b(broken|broke|noisy|stopped working|not working|won'?t (start|turn on)|leak(s|ing)?|repair|fix)\b/i.test(text)) return 'repair_or_replace';
  if (/\b(buy|buying|purchase|get a new|upgrade|replace)\b/i.test(text)) return 'buy_or_wait';
  const byWorkspace: Record<string, string> = {
    home: 'repair_or_replace',
    vehicles: 'repair_or_replace',
    property: 'repair_or_replace',
    shopping: 'buy_or_wait',
    subscriptions: 'renew_or_cancel',
    finance: 'recover_money',
    travel: 'book_or_hold',
    events: 'book_or_hold',
    family: 'resolve_conflict',
  };
  return byWorkspace[workspaceTemplate] ?? 'review_judgement';
}
