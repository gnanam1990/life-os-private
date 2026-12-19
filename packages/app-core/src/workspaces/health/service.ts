// Health (plan §21 #14): isolated and optional. Model route none is enforced
// here: a screen-generation request for a health case returns MODEL_ROUTE_NONE.
// Health episodes are never eligible for learning. No prescribing, no medical
// inference.

export type HealthError = 'MODEL_ROUTE_NONE';

export function screenGenerationForHealth(): { ok: false; error: HealthError } {
  return { ok: false, error: 'MODEL_ROUTE_NONE' };
}

export function healthEligibleForLearning(): boolean {
  return false;
}

export function healthClosure(ownerMarkedDone: boolean): 'open' | 'closed' {
  return ownerMarkedDone ? 'closed' : 'open';
}
