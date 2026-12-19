// Learning engine (plan §25, §31). Episodes under separate permissions;
// predictions sealed before the owner's first choice.

// The ten-step memory lifecycle of plan §25 as states.
export type EpisodeState =
  | 'captured'
  | 'permissioned'
  | 'indexed'
  | 'retrieved'
  | 'evaluated'
  | 'reviewed'
  | 'corrected'
  | 'superseded'
  | 'forgotten'
  | 'exported';

const LIFECYCLE: Readonly<Record<EpisodeState, readonly EpisodeState[]>> = {
  captured: ['permissioned', 'forgotten'],
  permissioned: ['indexed', 'forgotten'],
  indexed: ['retrieved', 'corrected', 'forgotten', 'exported'],
  retrieved: ['evaluated', 'corrected', 'superseded', 'forgotten', 'exported'],
  evaluated: ['reviewed', 'corrected', 'superseded', 'forgotten', 'exported'],
  reviewed: ['corrected', 'superseded', 'forgotten', 'exported'],
  corrected: ['indexed', 'forgotten'],
  superseded: ['forgotten', 'exported'],
  forgotten: [],
  exported: ['forgotten'],
};

export function lifecycleTransition(state: EpisodeState, next: EpisodeState): boolean {
  return LIFECYCLE[state].includes(next);
}

// Permissions per use: retrieval, evaluation, training, export, action evidence.
export type LearningUse = 'retrieval' | 'evaluation' | 'training' | 'export' | 'action_evidence';

export interface EpisodePermissions {
  retrieval: boolean;
  evaluation: boolean;
  training: boolean;
  export: boolean;
  actionEvidence: boolean;
}

export function usePermitted(permissions: EpisodePermissions, use: LearningUse): boolean {
  switch (use) {
    case 'retrieval':
      return permissions.retrieval;
    case 'evaluation':
      return permissions.evaluation;
    case 'training':
      return permissions.training;
    case 'export':
      return permissions.export;
    case 'action_evidence':
      return permissions.actionEvidence;
  }
}

// Eligibility: health data, credentials, children's records and identity
// documents are never eligible.
export type EpisodeKind = 'decision' | 'approval_routine' | 'approval_judgement';

export interface EpisodeInput {
  workspace: string;
  containsHealth: boolean;
  containsCredentials: boolean;
  containsChildRecords: boolean;
  containsIdentityDocuments: boolean;
}

export function eligible(input: EpisodeInput): boolean {
  if (input.workspace === 'health') return false;
  if (input.containsHealth) return false;
  if (input.containsCredentials) return false;
  if (input.containsChildRecords) return false;
  if (input.containsIdentityDocuments) return false;
  return true;
}

// Evaluation mode: commit a hash of the prediction before the Decide screen,
// reveal after the first choice. Any path that reads the prediction before
// the first choice is leakage and the episode is excluded.

export interface SealedPrediction {
  hash: string;
  nonce: string;
  sealedAt: string;
  revealedAt: string | null;
  leaked: boolean;
}

// The commitment binds a random nonce so identical predictions never produce
// identical commitments.
export async function sealPrediction(prediction: string, nowIso: string): Promise<SealedPrediction> {
  const nonce = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${nonce}:${prediction}`) as Uint8Array<ArrayBuffer>);
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { hash, nonce, sealedAt: nowIso, revealedAt: null, leaked: false };
}

// Reveal is valid only after the first choice is recorded, and only when the
// prediction was never read before that.
export function revealPrediction(sealed: SealedPrediction, firstChoiceAt: string | null, nowIso: string, readBeforeFirstChoice: boolean): SealedPrediction {
  if (readBeforeFirstChoice) return { ...sealed, leaked: true };
  if (firstChoiceAt === null) return sealed;
  return { ...sealed, revealedAt: nowIso };
}

// W02: a prediction revealed before sealing, or imported later, earns no
// sealed-fidelity credit.
export type FidelityCredit = 'sealed_fidelity' | 'excluded_leaked' | 'excluded_late' | 'excluded_skipped';

export function fidelityCredit(sealed: SealedPrediction | null, firstChoiceAt: string | null, predictionMadeAt: string | null): FidelityCredit {
  if (sealed === null || predictionMadeAt === null) return 'excluded_skipped';
  if (sealed.leaked) return 'excluded_leaked';
  if (firstChoiceAt !== null && predictionMadeAt >= firstChoiceAt) return 'excluded_late';
  if (sealed.revealedAt === null) return 'excluded_skipped';
  return 'sealed_fidelity';
}

// W03: duplicate approvals raise raw counts but not the effective count.
export function effectiveCount(approvalIds: readonly string[]): { raw: number; effective: number } {
  return { raw: approvalIds.length, effective: new Set(approvalIds).size };
}

// Routine approvals are kept apart from judgement.
export function clusterOf(kind: EpisodeKind): 'routine' | 'judgement' | 'decision' {
  switch (kind) {
    case 'approval_routine':
      return 'routine';
    case 'approval_judgement':
      return 'judgement';
    case 'decision':
      return 'decision';
  }
}

// W09: revoking an episode removes derived indexes, taints adapter records
// and returns a report.
export interface RevocationReport {
  episodeId: string;
  indexesRemoved: readonly string[];
  adapterRecordsTainted: readonly string[];
  retrievalBlocked: boolean;
}

export function revokeEpisode(
  episodeId: string,
  derivedIndexes: readonly { id: string; episodeId: string }[],
  adapterRecords: readonly { id: string; episodeIds: readonly string[] }[],
): RevocationReport {
  return {
    episodeId,
    indexesRemoved: derivedIndexes.filter((i) => i.episodeId === episodeId).map((i) => i.id),
    adapterRecordsTainted: adapterRecords.filter((a) => a.episodeIds.includes(episodeId)).map((a) => a.id),
    retrievalBlocked: true,
  };
}

// The adapter stage is not built. The code holds only its gate check: 400
// eligible effective cases and a later held-out 100.
export const ADAPTER_GATE = { minEligibleEffective: 400, heldOut: 100 } as const;

export function adapterGateOpen(eligibleEffective: number, heldOutCount: number): boolean {
  return eligibleEffective >= ADAPTER_GATE.minEligibleEffective && heldOutCount >= ADAPTER_GATE.heldOut;
}

// Weekly scorecard metrics on the same examples in time order.
export interface ScorecardInput {
  sealedFidelity: number;
  excludedLeaked: number;
  excludedLate: number;
  excludedSkipped: number;
  routineCount: number;
  judgementCount: number;
}

export function scorecard(input: ScorecardInput): {
  fidelityRate: number | null;
  leakageRate: number | null;
  total: number;
} {
  const total = input.sealedFidelity + input.excludedLeaked + input.excludedLate + input.excludedSkipped;
  return {
    fidelityRate: total === 0 ? null : input.sealedFidelity / total,
    leakageRate: total === 0 ? null : input.excludedLeaked / total,
    total,
  };
}
