import { OPINION_STANCES, type OpinionStance } from '@lifeos/contracts';
import { NOTHING_TO_CHALLENGE } from './opinions.js';

// Maps the stances code computed (opinions.ts) onto the closed list of words a generated board
// may show. The mapping is code: the model never chooses a stance, it copies these words, and
// the validator refuses any column whose word differs.

const isStance = (value: string): value is OpinionStance => (OPINION_STANCES as readonly string[]).includes(value);

export interface ComputedStances {
  mirror: { status: string; stance: string };
  advisor: { stance: string };
  challenger: { stance: string };
}

export interface DisplayStances {
  mirror: OpinionStance;
  advisor: OpinionStance;
  challenger: OpinionStance;
}

export function displayStances(computed: ComputedStances): DisplayStances {
  const mirror: OpinionStance =
    computed.mirror.status === 'insufficient_history' ? 'insufficient_history' : isStance(computed.mirror.stance) ? computed.mirror.stance : 'abstain';
  const advisor: OpinionStance = isStance(computed.advisor.stance) ? computed.advisor.stance : 'abstain';
  // Every challenge (a missing figure, an expiring term, a conflict, a judgement gap) is a question.
  // Nothing to challenge stays an abstention on the closed list (D-display-stances).
  const challengerAbstains = computed.challenger.stance === 'abstain' || computed.challenger.stance === NOTHING_TO_CHALLENGE;
  const challenger: OpinionStance = challengerAbstains ? 'abstain' : 'question';
  return { mirror, advisor, challenger };
}
