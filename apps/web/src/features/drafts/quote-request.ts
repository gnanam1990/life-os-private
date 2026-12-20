// The source text of a draft quote request (Decide: "Create a draft quote request"). A shop is
// asked for a price for the problem and the parts to quote. Nothing the owner typed as a figure
// (their budget, another quote, a new price) is shared: a sentence that holds a number or a
// money word is left out.

const FIGURE = /\d|[₹$€£¥]|\b(budget|afford|can spend|quoted|costs?|price|rs\.?|inr|usd|eur|gbp)\b/i;

/** The sentences of `objective` that state the problem without any figure. */
function problemSentences(objective: string): string[] {
  return objective
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !FIGURE.test(s));
}

// "to replace the drain pump", "repair the door seal": the part after a repair verb, up to
// the next figure word or punctuation. Only the words of the part are kept, never a number.
const PART = /\b(?:replace|replacing|repair|repairing|fix|fixing|change|changing)\s+(?:the|a|an|its|my|our)\s+([a-z][a-z\- ]{1,40}?)(?=\s+(?:for|at|costs?|is|was|and)\b|[.,;!?]|$)/gi;

/** Parts named in the case text, for a quote that lists none. */
function partsInText(objective: string): string[] {
  const found = [...objective.matchAll(PART)].map((m) => (m[1] ?? '').trim().toLowerCase());
  return [...new Set(found.filter((p) => p.length > 0 && !FIGURE.test(p)))];
}

export function quoteRequestSource(objective: string, parts: readonly string[]): string {
  const problem = problemSentences(objective);
  const listed = parts.map((p) => p.trim()).filter((p) => p.length > 0 && !FIGURE.test(p));
  const items = listed.length > 0 ? listed : partsInText(objective);
  return [
    'Request a written quote from a repair shop or seller.',
    problem.length > 0 ? `The problem: ${problem.join(' ')}` : null,
    items.length > 0 ? `Parts to quote: ${items.join(', ')}.` : null,
    'Ask for the price of parts and labour, any call-out or delivery fee, and how long the quote is valid.',
  ]
    .filter((line): line is string => line !== null)
    .join('\n');
}
