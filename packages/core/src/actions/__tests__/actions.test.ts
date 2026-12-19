import { describe, expect, it } from 'vitest';
import {
  approve,
  idempotencyKeyFor,
  prepare,
  recordHandoff,
  requestsBlocked,
  transition,
  useAuthorization,
  type ActionEvent,
  type ActionState,
} from '../actions.js';
import {
  approvalValid,
  commitmentPreconditions,
  delegationAllowed,
  executorExists,
  inAppSendingEnabled,
  isRestricted,
  planApprovalAuthorizesPurchase,
  RESTRICTED_KINDS,
} from '../../policy/policy.js';

const NOW = '2026-12-19T00:00:00.000Z';

const LEGAL: readonly [ActionState, ActionEvent, ActionState][] = [
  ['prepared', 'submit', 'awaiting_approval'],
  ['awaiting_approval', 'expire', 'expired'],
  ['awaiting_approval', 'reject', 'rejected'],
  ['awaiting_approval', 'approve', 'authorized'],
  ['authorized', 'send_start', 'sending'],
  ['sending', 'timeout', 'unknown'],
  ['sending', 'acknowledged', 'verifying'],
  ['unknown', 'reconciled', 'verifying'],
  ['unknown', 'unresolvable', 'human_review'],
  ['verifying', 'evidence_matched', 'verified'],
  ['verifying', 'evidence_inconsistent', 'human_review'],
  ['verified', 'verified_outcome_pending', 'outcome_due'],
  ['outcome_due', 'outcome_checked', 'closed'],
];

const STATES: readonly ActionState[] = [
  'prepared', 'awaiting_approval', 'expired', 'rejected', 'authorized', 'sending',
  'unknown', 'verifying', 'human_review', 'verified', 'outcome_due', 'closed',
];

const EVENTS: readonly ActionEvent[] = [
  'submit', 'expire', 'reject', 'approve', 'send_start', 'timeout', 'acknowledged',
  'reconciled', 'unresolvable', 'evidence_matched', 'evidence_inconsistent',
  'verified_outcome_pending', 'outcome_checked',
];

describe('state machine transition table', () => {
  it('every legal transition works', () => {
    for (const [from, event, to] of LEGAL) {
      expect(transition(from, event)).toBe(to);
    }
  });

  it('every other transition is rejected', () => {
    const legalSet = new Set(LEGAL.map(([f, e]) => `${f}:${e}`));
    for (const state of STATES) {
      for (const event of EVENTS) {
        if (legalSet.has(`${state}:${event}`)) continue;
        expect(transition(state, event)).toBeNull();
      }
    }
  });
});

describe('prepare and approve', () => {
  it('prepare returns an immutable preview with hash and expiry', async () => {
    const preview = await prepare({ amountMinor: 42000, merchant: 'Acme' }, NOW, 3600);
    expect(preview.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(preview.expiresAt).toBe('2026-12-19T01:00:00.000Z');
    expect(Object.isFrozen(preview.details)).toBe(true);
    const same = await prepare({ amountMinor: 42000, merchant: 'Acme' }, NOW, 3600);
    expect(same.hash).toBe(preview.hash);
    const different = await prepare({ amountMinor: 43000, merchant: 'Acme' }, NOW, 3600);
    expect(different.hash).not.toBe(preview.hash);
  });

  it('approve checks approver, revision, target and expiry; one-use authorisation', () => {
    const base = {
      approverRole: 'owner',
      expectedRevision: 1,
      currentRevision: 1,
      previewHash: 'abc1234567890def',
      currentPreviewHash: 'abc1234567890def',
      nowIso: NOW,
      previewExpiresAt: '2026-12-19T01:00:00.000Z',
    };
    const ok = approve(base);
    expect(ok.ok).toBe(true);
    expect(approve({ ...base, approverRole: 'viewer' }).ok).toBe(false);
    expect(approve({ ...base, approverRole: 'approver' }).ok).toBe(true);
    expect(approve({ ...base, currentRevision: 2 })).toEqual({ ok: false, reason: 'stale_revision' });
    expect(approve({ ...base, currentPreviewHash: 'different' })).toEqual({ ok: false, reason: 'details_changed' });
    expect(approve({ ...base, nowIso: '2026-12-19T02:00:00.000Z' })).toEqual({ ok: false, reason: 'expired' });

    const auth = { id: 'auth_1', usedAt: null };
    const first = useAuthorization(auth, NOW);
    expect(first.ok).toBe(true);
    if (first.ok) {
      const second = useAuthorization(first.authorization, NOW);
      expect(second).toEqual({ ok: false, reason: 'authorization_used' });
    }
  });

  it('W06: a change after approval fails the old approval', () => {
    expect(approvalValid('hash_a', 'hash_a')).toBe(true);
    expect(approvalValid('hash_a', 'hash_b')).toBe(false);
  });

  it('a repeated click reuses the idempotency key', () => {
    expect(idempotencyKeyFor('act1')).toBe('idem_action_act1');
    expect(idempotencyKeyFor('act1')).toBe(idempotencyKeyFor('act1'));
  });

  it('hand-off records handed_off and waits for evidence', () => {
    const handed = recordHandoff(NOW);
    expect(handed.state).toBe('handed_off');
    expect(handed.waitingFor).toBe('evidence');
  });
});

describe('policy', () => {
  it('restricted kinds have no executor and no action type', () => {
    for (const kind of RESTRICTED_KINDS) {
      expect(isRestricted(kind)).toBe(true);
      expect(executorExists(kind)).toBe(false);
    }
    expect(isRestricted('send_message')).toBe(false);
    expect(executorExists('send_message')).toBe(true);
  });

  it('limited delegation needs policy, caps, expiry, no revocation and audit sampling', () => {
    const policy = {
      writtenBy: 'owner' as const,
      caps: { maxAmountMinor: 50000, currency: 'USD' },
      expiresAt: '2027-01-01T00:00:00.000Z',
      revokedAt: null,
      auditSampleRate: 0.2,
    };
    expect(delegationAllowed(policy, 40000, 'USD', NOW)).toBe(true);
    expect(delegationAllowed(null, 40000, 'USD', NOW)).toBe(false);
    expect(delegationAllowed({ ...policy, revokedAt: NOW }, 40000, 'USD', NOW)).toBe(false);
    expect(delegationAllowed(policy, 40000, 'USD', '2027-06-01T00:00:00.000Z')).toBe(false);
    expect(delegationAllowed(policy, 60000, 'USD', NOW)).toBe(false);
    expect(delegationAllowed(policy, 40000, 'EUR', NOW)).toBe(false);
    expect(delegationAllowed({ ...policy, auditSampleRate: 0 }, 40000, 'USD', NOW)).toBe(false);
  });

  it('external commitments need exact confirmation, fresh status and verified receipt', () => {
    expect(commitmentPreconditions({ exactDetailsConfirmed: true, providerStatusFresh: true, receiptVerified: true })).toBe(true);
    expect(commitmentPreconditions({ exactDetailsConfirmed: false, providerStatusFresh: true, receiptVerified: true })).toBe(false);
    expect(commitmentPreconditions({ exactDetailsConfirmed: true, providerStatusFresh: false, receiptVerified: true })).toBe(false);
    expect(commitmentPreconditions({ exactDetailsConfirmed: true, providerStatusFresh: true, receiptVerified: false })).toBe(false);
  });

  it('in-app sending stays off until Gate C; plan approval never authorizes purchase', () => {
    expect(inAppSendingEnabled(false)).toBe(false);
    expect(inAppSendingEnabled(true)).toBe(true);
    expect(planApprovalAuthorizesPurchase()).toBe(false);
  });

  it('W14: panic lock or grant expiry blocks further requests', () => {
    expect(requestsBlocked({ panicLocked: true, grantsExpired: false })).toBe(true);
    expect(requestsBlocked({ panicLocked: false, grantsExpired: true })).toBe(true);
    expect(requestsBlocked({ panicLocked: false, grantsExpired: false })).toBe(false);
  });
});
