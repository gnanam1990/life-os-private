import { describe, expect, it } from 'vitest';
import {
  adapterGateOpen,
  clusterOf,
  effectiveCount,
  eligible,
  fidelityCredit,
  lifecycleTransition,
  revealPrediction,
  revokeEpisode,
  scorecard,
  sealPrediction,
  usePermitted,
} from '../learning.js';

const NOW = '2026-12-19T00:00:00.000Z';
const BEFORE = '2026-12-18T00:00:00.000Z';
const AFTER = '2026-12-20T00:00:00.000Z';

describe('lifecycle', () => {
  it('the ten states transition only along the lifecycle', () => {
    expect(lifecycleTransition('captured', 'permissioned')).toBe(true);
    expect(lifecycleTransition('permissioned', 'indexed')).toBe(true);
    expect(lifecycleTransition('indexed', 'retrieved')).toBe(true);
    expect(lifecycleTransition('corrected', 'indexed')).toBe(true);
    expect(lifecycleTransition('forgotten', 'indexed')).toBe(false);
    expect(lifecycleTransition('captured', 'retrieved')).toBe(false);
    expect(lifecycleTransition('exported', 'forgotten')).toBe(true);
  });

  it('permissions gate each use independently', () => {
    const permissions = { retrieval: true, evaluation: false, training: false, export: true, actionEvidence: false };
    expect(usePermitted(permissions, 'retrieval')).toBe(true);
    expect(usePermitted(permissions, 'evaluation')).toBe(false);
    expect(usePermitted(permissions, 'training')).toBe(false);
    expect(usePermitted(permissions, 'export')).toBe(true);
    expect(usePermitted(permissions, 'action_evidence')).toBe(false);
  });
});

describe('eligibility', () => {
  it('health, credentials, children and identity documents are never eligible', () => {
    const base = { workspace: 'shopping', containsHealth: false, containsCredentials: false, containsChildRecords: false, containsIdentityDocuments: false };
    expect(eligible(base)).toBe(true);
    expect(eligible({ ...base, workspace: 'health' })).toBe(false);
    expect(eligible({ ...base, containsHealth: true })).toBe(false);
    expect(eligible({ ...base, containsCredentials: true })).toBe(false);
    expect(eligible({ ...base, containsChildRecords: true })).toBe(false);
    expect(eligible({ ...base, containsIdentityDocuments: true })).toBe(false);
  });
});

describe('sealing', () => {
  it('seal commits a hash; reveal after the first choice earns credit', async () => {
    const sealed = await sealPrediction('repair', BEFORE);
    expect(sealed.hash).toMatch(/^[0-9a-f]{64}$/);
    const revealed = revealPrediction(sealed, NOW, AFTER, false);
    expect(revealed.revealedAt).toBe(AFTER);
    expect(fidelityCredit(revealed, NOW, BEFORE)).toBe('sealed_fidelity');
  });

  it('leakage: any read before the first choice excludes the episode', async () => {
    const sealed = await sealPrediction('repair', BEFORE);
    const leaked = revealPrediction(sealed, NOW, AFTER, true);
    expect(leaked.leaked).toBe(true);
    expect(fidelityCredit(leaked, NOW, BEFORE)).toBe('excluded_leaked');
  });

  it('W02: a late or skipped prediction earns no sealed-fidelity credit', async () => {
    const sealed = await sealPrediction('repair', AFTER);
    const revealed = revealPrediction(sealed, NOW, AFTER, false);
    expect(fidelityCredit(revealed, NOW, AFTER)).toBe('excluded_late');
    expect(fidelityCredit(null, NOW, null)).toBe('excluded_skipped');
    const unrevealed = await sealPrediction('repair', BEFORE);
    expect(fidelityCredit(unrevealed, NOW, BEFORE)).toBe('excluded_skipped');
  });

  it('no reveal happens before the first choice', async () => {
    const sealed = await sealPrediction('repair', BEFORE);
    const still = revealPrediction(sealed, null, NOW, false);
    expect(still.revealedAt).toBeNull();
  });
});

describe('counts and clusters', () => {
  it('W03: duplicate approvals raise raw counts but not the effective count', () => {
    expect(effectiveCount(['a1', 'a1', 'a2'])).toEqual({ raw: 3, effective: 2 });
    expect(effectiveCount([])).toEqual({ raw: 0, effective: 0 });
  });

  it('routine approvals are kept apart from judgement', () => {
    expect(clusterOf('approval_routine')).toBe('routine');
    expect(clusterOf('approval_judgement')).toBe('judgement');
    expect(clusterOf('decision')).toBe('decision');
  });
});

describe('revocation and gates', () => {
  it('W09: revoking removes indexes, taints adapter records, blocks retrieval', () => {
    const report = revokeEpisode(
      'ep1',
      [
        { id: 'idx1', episodeId: 'ep1' },
        { id: 'idx2', episodeId: 'ep2' },
      ],
      [{ id: 'ar1', episodeIds: ['ep1', 'ep2'] }],
    );
    expect(report.indexesRemoved).toEqual(['idx1']);
    expect(report.adapterRecordsTainted).toEqual(['ar1']);
    expect(report.retrievalBlocked).toBe(true);
  });

  it('the adapter gate needs 400 eligible effective cases and a held-out 100', () => {
    expect(adapterGateOpen(400, 100)).toBe(true);
    expect(adapterGateOpen(399, 100)).toBe(false);
    expect(adapterGateOpen(400, 99)).toBe(false);
  });

  it('scorecard rates on the same examples', () => {
    const card = scorecard({ sealedFidelity: 7, excludedLeaked: 1, excludedLate: 1, excludedSkipped: 1, routineCount: 5, judgementCount: 2 });
    expect(card.fidelityRate).toBe(0.7);
    expect(card.leakageRate).toBe(0.1);
    expect(card.total).toBe(10);
    expect(scorecard({ sealedFidelity: 0, excludedLeaked: 0, excludedLate: 0, excludedSkipped: 0, routineCount: 0, judgementCount: 0 }).fidelityRate).toBeNull();
  });
});
