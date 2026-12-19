import type { ApiEnvelope, Case, Decision } from '@lifeos/contracts';
import type { RequestContext } from './deps.js';
import type { ThreadService } from './service.js';

// Due check-ins (CHAT-UI 2.1): a decided case whose check-in date has come gets one scheduler
// message in its thread, as a watch crossing does: a code line and the outcome card. The request
// key holds the decision and its date, so a check-in posts once, and again only if the owner
// moves the date.

export interface CheckInDeps {
  decisions: () => Promise<readonly Decision[]>;
  caseById: (id: string) => Promise<Case | null>;
  threads: Pick<ThreadService, 'postScheduled'>;
  /** Today in the owner's timezone, YYYY-MM-DD. */
  today: () => string;
}

/** Today's date in a timezone, as YYYY-MM-DD. */
export function localDate(now: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

/** POST /v1/check-ins/run: post every due check-in that has not been posted. */
export async function runDueCheckIns(context: RequestContext, deps: CheckInDeps): Promise<ApiEnvelope> {
  const today = deps.today();
  let posted = 0;
  for (const decision of await deps.decisions()) {
    if (decision.checkInDate > today || decision.outcome !== null) continue;
    const theCase = await deps.caseById(decision.caseId);
    // An outcome closes the case; a closed case has nothing to check in on.
    if (theCase === null || theCase.state === 'done') continue;
    const messageId = await deps.threads.postScheduled(
      context,
      decision.caseId,
      [
        { kind: 'line', origin: 'code', key: 'check_in_due', refs: { case: decision.caseId, decision: decision.id } },
        { kind: 'card', template: 'form', cardType: 'outcome_form', ref: { kind: 'decision', id: decision.id }, revisionAtPost: decision.revision },
      ],
      { objectType: 'decision', objectId: decision.id },
      `thread:checkin:${decision.id}:${decision.checkInDate}`,
    );
    if (messageId !== null) posted += 1;
  }
  return { success: true, data: { posted }, error: null, meta: {} } as ApiEnvelope;
}
