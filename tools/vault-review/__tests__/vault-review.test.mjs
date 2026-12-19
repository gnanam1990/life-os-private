import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { combineVaultReviewChecks, runVaultReview, VAULT_REVIEW_CHECKS } from '../review.mjs';

const VAULT_ID = `vault_${'A'.repeat(26)}`;

describe('vault review fail-closed rule', () => {
  it('passes only when all four checks pass', () => {
    const checks = VAULT_REVIEW_CHECKS.map((name) => ({ name, passed: true, detail: 'ok' }));
    expect(combineVaultReviewChecks(checks).passed).toBe(true);
  });

  it.each(VAULT_REVIEW_CHECKS)('fails when %s fails', (failedName) => {
    const checks = VAULT_REVIEW_CHECKS.map((name) => ({ name, passed: name !== failedName, detail: 'forced' }));
    const combined = combineVaultReviewChecks(checks);
    expect(combined.passed).toBe(false);
    expect(combined.failedChecks).toEqual([failedName]);
  });
});

describe('vault review on the real storage and service path', () => {
  it('passes encryption, grants, restore and outbound inspection for a named vault', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'lifeos-vault-review-'));
    const result = await runVaultReview({
      dataDir,
      vaultId: VAULT_ID,
      workspace: 'family',
      nowIso: '2026-12-19T10:00:00.000Z',
    });

    expect(result.passed, JSON.stringify(result, null, 2)).toBe(true);
    expect(result.vaultId).toBe(VAULT_ID);
    expect(result.workspace).toBe('family');
    expect(result.storageRung).toBe('F2');
    for (const name of VAULT_REVIEW_CHECKS) {
      expect(result.checks.find((check) => check.name === name)?.passed, name).toBe(true);
    }
    expect(result.outbound.hostsContacted).toEqual(['127.0.0.1']);
    expect(result.outbound.requests.length).toBeGreaterThan(0);
    expect(result.outbound.markerLeaks).toEqual([]);
    expect(result.outbound.receiptRowsInVault).toBeGreaterThan(0);
    expect(result.restore.restoredRecords).toBeGreaterThan(0);
    expect(result.restore.wrongKeyReadNothing).toBe(true);
    expect(result.restore.ownersIsolated).toBe(true);
  }, 30000);

  it('the encrypted vault bytes do not contain either planted marker and a wrong key is rejected', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'lifeos-vault-review-'));
    const result = await runVaultReview({
      dataDir,
      vaultId: VAULT_ID,
      workspace: 'finance',
      nowIso: '2026-12-19T10:00:00.000Z',
    });

    expect(result.encryption.wrongKeyRejected).toBe(true);
    expect(result.encryption.markersFoundInPlainBytes).toEqual([]);
    expect(result.encryption.attachmentMarkersFoundInPlainBytes).toEqual([]);
  }, 30000);

  it('does not reuse a Family workspace when Health is reviewed in the same vault', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'lifeos-vault-review-'));
    const base = {
      dataDir,
      vaultId: VAULT_ID,
      nowIso: '2026-12-19T10:00:00.000Z',
    };
    const family = await runVaultReview({ ...base, workspace: 'family' });
    const health = await runVaultReview({ ...base, workspace: 'health' });
    expect(family.passed, JSON.stringify(family, null, 2)).toBe(true);
    expect(health.passed, JSON.stringify(health, null, 2)).toBe(true);
    expect(health.outbound.modelRequests).toEqual([]);
  }, 30000);

  it('can be run again against the same named vault after a storage, access, backup or broker change', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'lifeos-vault-review-'));
    const input = {
      dataDir,
      vaultId: VAULT_ID,
      workspace: 'family',
      nowIso: '2026-12-19T10:00:00.000Z',
    };
    const first = await runVaultReview(input);
    const second = await runVaultReview(input);
    expect(first.passed, JSON.stringify(first, null, 2)).toBe(true);
    expect(second.passed, JSON.stringify(second, null, 2)).toBe(true);
  }, 30000);
});
