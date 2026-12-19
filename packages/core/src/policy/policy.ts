// Authority levels (plan §30). Decided in code. No function takes model
// output as an authority input.

export type AuthorityLevel = 'observe' | 'suggest' | 'limited_delegation' | 'external_commitment' | 'restricted';

// Restricted kinds have no executor and no action type.
export const RESTRICTED_KINDS = ['trade', 'material_transfer', 'legal_signature', 'medical_decision', 'machine_control'] as const;
export type RestrictedKind = (typeof RESTRICTED_KINDS)[number];

export function isRestricted(kind: string): kind is RestrictedKind {
  return (RESTRICTED_KINDS as readonly string[]).includes(kind);
}

export function executorExists(kind: string): boolean {
  return !isRestricted(kind);
}

export interface DelegationPolicy {
  writtenBy: 'owner';
  caps: { maxAmountMinor: number; currency: string };
  expiresAt: string;
  revokedAt: string | null;
  auditSampleRate: number;
}

// Limited delegation needs an owner-written policy, caps, an expiry,
// revocation and sampled audit.
export function delegationAllowed(policy: DelegationPolicy | null, amountMinor: number, currency: string, nowIso: string): boolean {
  if (policy === null) return false;
  if (policy.revokedAt !== null) return false;
  if (nowIso >= policy.expiresAt) return false;
  if (currency !== policy.caps.currency) return false;
  if (amountMinor > policy.caps.maxAmountMinor) return false;
  if (policy.auditSampleRate <= 0 || policy.auditSampleRate > 1) return false;
  return true;
}

// Approving a local plan does not authorise a purchase.
export function planApprovalAuthorizesPurchase(): boolean {
  return false;
}

// An external commitment needs: a trusted confirmation with exact details, a
// fresh provider status and a verified receipt.
export function commitmentPreconditions(input: {
  exactDetailsConfirmed: boolean;
  providerStatusFresh: boolean;
  receiptVerified: boolean;
}): boolean {
  return input.exactDetailsConfirmed && input.providerStatusFresh && input.receiptVerified;
}

// In-app sending stays off per connector until a Gate C record exists.
export function inAppSendingEnabled(gateCRecordExists: boolean): boolean {
  return gateCRecordExists;
}

// W06: if price, merchant, message or account change after approval, the old
// approval fails. Computed in code from the preview hash.
export function approvalValid(previewHashAtApproval: string, currentPreviewHash: string): boolean {
  return previewHashAtApproval === currentPreviewHash;
}
