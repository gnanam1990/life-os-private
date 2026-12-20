// A short title for a case and its thread, made from the owner's objective: the first
// sentence, cut at a word under MAX_TITLE characters. The full objective stays on the case.

const MAX_TITLE = 60;

export function caseTitle(objective: string): string {
  const text = objective.trim().replace(/\s+/g, ' ');
  if (text === '') return 'Case';
  const first = (text.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? text).replace(/\.+$/, '');
  if (first.length <= MAX_TITLE) return first;
  const cut = first.slice(0, MAX_TITLE - 1);
  const atWord = cut.slice(0, Math.max(cut.lastIndexOf(' '), 1)).replace(/[\s,;:]+$/, '');
  return `${atWord}…`;
}
