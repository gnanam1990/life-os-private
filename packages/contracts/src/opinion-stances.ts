// The stance words an Opinion may show on a generated board. Code computes each column's stance
// (@lifeos/core opinions) and maps it onto this list with `displayStances`; the OpenUI library's
// Opinion component accepts exactly these words, and the validator checks each column's word
// against the one code computed. Shared here so the two sides can never drift apart.
export const OPINION_STANCES = [
  'repair',
  'replace',
  'buy',
  'wait',
  'watch',
  'question',
  'abstain',
  'insufficient_history',
] as const;

export type OpinionStance = (typeof OPINION_STANCES)[number];
