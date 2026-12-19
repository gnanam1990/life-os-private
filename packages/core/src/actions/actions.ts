// The action state machine of plan §30, exactly.

export type ActionState =
  | 'prepared'
  | 'awaiting_approval'
  | 'expired'
  | 'rejected'
  | 'authorized'
  | 'sending'
  | 'unknown'
  | 'verifying'
  | 'human_review'
  | 'verified'
  | 'outcome_due'
  | 'closed';

export type ActionEvent =
  | 'submit'
  | 'expire'
  | 'reject'
  | 'approve'
  | 'send_start'
  | 'timeout'
  | 'acknowledged'
  | 'reconciled'
  | 'unresolvable'
  | 'evidence_matched'
  | 'evidence_inconsistent'
  | 'verified_outcome_pending'
  | 'outcome_checked';

const TRANSITIONS: Readonly<Record<ActionState, Readonly<Partial<Record<ActionEvent, ActionState>>>>> = {
  prepared: { submit: 'awaiting_approval' },
  awaiting_approval: { expire: 'expired', reject: 'rejected', approve: 'authorized' },
  expired: {},
  rejected: {},
  authorized: { send_start: 'sending' },
  sending: { timeout: 'unknown', acknowledged: 'verifying' },
  unknown: { reconciled: 'verifying', unresolvable: 'human_review' },
  verifying: { evidence_matched: 'verified', evidence_inconsistent: 'human_review' },
  human_review: {},
  verified: { verified_outcome_pending: 'outcome_due' },
  outcome_due: { outcome_checked: 'closed' },
  closed: {},
};

export function transition(state: ActionState, event: ActionEvent): ActionState | null {
  return TRANSITIONS[state][event] ?? null;
}

export interface Preview {
  hash: string;
  expiresAt: string;
  details: Readonly<Record<string, unknown>>;
}

// Key order never changes what was approved: the hash covers a canonical
// serialization with recursively sorted keys.
function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value !== null && typeof value === 'object') {
    // Null prototype: keys like __proto__ stay own properties and enter the hash.
    const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      Object.defineProperty(out, key, {
        value: canonicalize((value as Record<string, unknown>)[key]),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return out;
  }
  return value;
}

// prepare returns an immutable preview with a hash and an expiry.
export async function prepare(details: Readonly<Record<string, unknown>>, nowIso: string, ttlSeconds: number): Promise<Preview> {
  const encoded = new TextEncoder().encode(JSON.stringify(canonicalize(details)));
  const digest = await crypto.subtle.digest('SHA-256', encoded as Uint8Array<ArrayBuffer>);
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return {
    hash,
    expiresAt: new Date(Date.parse(nowIso) + ttlSeconds * 1000).toISOString(),
    details: Object.freeze({ ...details }),
  };
}

export interface ApprovalCheck {
  approverRole: string;
  expectedRevision: number;
  currentRevision: number;
  previewHash: string;
  currentPreviewHash: string;
  nowIso: string;
  previewExpiresAt: string;
}

// approve checks approver, revision and target and issues a one-use
// authorisation. An edit invalidates the approval.
export function approve(check: ApprovalCheck): { ok: true; authorizationId: string } | { ok: false; reason: string } {
  if (check.approverRole !== 'owner' && check.approverRole !== 'approver') return { ok: false, reason: 'approver_not_permitted' };
  if (check.expectedRevision !== check.currentRevision) return { ok: false, reason: 'stale_revision' };
  if (check.previewHash !== check.currentPreviewHash) return { ok: false, reason: 'details_changed' };
  if (check.nowIso >= check.previewExpiresAt) return { ok: false, reason: 'expired' };
  return { ok: true, authorizationId: `auth_${check.previewHash.slice(0, 16)}` };
}

export interface Authorization {
  id: string;
  usedAt: string | null;
}

// One use only.
export function useAuthorization(auth: Authorization, nowIso: string): { ok: true; authorization: Authorization } | { ok: false; reason: string } {
  if (auth.usedAt !== null) return { ok: false, reason: 'authorization_used' };
  return { ok: true, authorization: { ...auth, usedAt: nowIso } };
}

// W14: panic lock or grant expiry during work blocks further requests.
export type LockState = { panicLocked: boolean; grantsExpired: boolean };

export function requestsBlocked(lock: LockState): boolean {
  return lock.panicLocked || lock.grantsExpired;
}

// A repeated click reuses the idempotency key.
export function idempotencyKeyFor(actionId: string): string {
  return `idem_action_${actionId}`;
}

// Hand-off: the action records handed_off and waits for evidence.
export interface HandedOff {
  state: 'handed_off';
  waitingFor: 'evidence';
  at: string;
}

export function recordHandoff(at: string): HandedOff {
  return { state: 'handed_off', waitingFor: 'evidence', at };
}
