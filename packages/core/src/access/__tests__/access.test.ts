import { describe, expect, it } from 'vitest';
import type { Grant, Profile } from '@lifeos/contracts';
import {
  brokerContext,
  can,
  combinableApprovalScopes,
  fieldGranted,
  grantActive,
  revokeGrant,
  validateCustomFields,
} from '../access.js';

const NOW = '2026-12-19T00:00:00.000Z';

function profile(role: Profile['role'], isChild = false): Profile {
  return { id: `prof_${'0'.repeat(25)}1`, displayName: 'x', role, isChild };
}

function grant(overrides: Partial<Grant> = {}): Grant {
  return {
    id: `grant_${'0'.repeat(25)}1`,
    fromWorkspaceId: `ws_${'0'.repeat(25)}A`,
    toWorkspaceId: `ws_${'0'.repeat(25)}B`,
    field: 'available_amount',
    purpose: 'trip planning',
    expiresAt: '2027-01-01T00:00:00.000Z',
    revokedAt: null,
    vaultId: `vault_${'0'.repeat(25)}1`,
    revision: 1,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

describe('permission matrix', () => {
  it('roles carry their permissions', () => {
    expect(can(profile('owner'), 'manage_vault')).toBe(true);
    expect(can(profile('member'), 'decide')).toBe(true);
    expect(can(profile('member'), 'manage_grants')).toBe(false);
    expect(can(profile('approver'), 'approve')).toBe(true);
    expect(can(profile('approver'), 'decide')).toBe(false);
    expect(can(profile('operator'), 'operate_monitor')).toBe(true);
    expect(can(profile('viewer'), 'view_amounts')).toBe(true);
    expect(can(profile('viewer'), 'create_case')).toBe(false);
    expect(can(profile('auditor'), 'export')).toBe(true);
    expect(can(profile('auditor'), 'view_amounts')).toBe(false);
  });

  it('a child profile has no financial credentials and no provider actions', () => {
    expect(can(profile('member', true), 'provider_actions')).toBe(false);
    expect(can(profile('owner', true), 'manage_vault')).toBe(false);
    expect(can(profile('owner', true), 'export')).toBe(false);
    expect(can(profile('member', true), 'decide')).toBe(true);
  });
});

describe('grants', () => {
  it('an expired grant behaves like no grant', () => {
    const expired = grant({ expiresAt: '2026-01-01T00:00:00.000Z' });
    expect(grantActive(expired, NOW)).toBe(false);
    expect(fieldGranted([expired], `ws_${'0'.repeat(25)}A`, `ws_${'0'.repeat(25)}B`, 'available_amount', NOW)).toBe(false);
  });

  it('a revoked grant is inactive', () => {
    expect(grantActive(grant({ revokedAt: NOW }), NOW)).toBe(false);
  });

  it('W20: the context broker issues only the granted fields', () => {
    const source = {
      workspaceId: `ws_${'0'.repeat(25)}A`,
      fields: { busy_intervals: [{ start: 'a', end: 'b' }], payroll_total: 12345, private_notes: 'x' },
    };
    const g = grant({ field: 'busy_intervals' });
    const ctx = brokerContext([g], source, `ws_${'0'.repeat(25)}B`, NOW, 300);
    expect(Object.keys(ctx.fields)).toEqual(['busy_intervals']);
    expect(ctx.fields['payroll_total']).toBeUndefined();
    expect(ctx.expiresAt).toBe('2026-12-19T00:05:00.000Z');
  });

  it('W08: nothing crosses without a grant — not even the field name list', () => {
    const source = { workspaceId: `ws_${'0'.repeat(25)}A`, fields: { payroll_total: 12345 } };
    const ctx = brokerContext([], source, `ws_${'0'.repeat(25)}B`, NOW, 300);
    expect(ctx.fields).toEqual({});
  });

  it('W19: revoking invalidates and lists what was derived', () => {
    const g = grant();
    const derived = [
      { kind: 'plan' as const, id: 'plan1', grantId: g.id },
      { kind: 'alert' as const, id: 'alert1', grantId: g.id },
      { kind: 'plan' as const, id: 'plan2', grantId: 'other' },
    ];
    const result = revokeGrant(g, derived, NOW);
    expect(result.grant.revokedAt).toBe(NOW);
    expect(result.invalidatedPlans).toEqual(['plan1']);
    expect(result.invalidatedAlerts).toEqual(['alert1']);
  });
});

describe('custom workspaces and approval scopes', () => {
  it('W18: custom fields are validated in code against a fixed type set', () => {
    expect(validateCustomFields([{ name: 'asset_name', type: 'text' }])).toEqual([]);
    expect(validateCustomFields([{ name: 'Bad Name', type: 'text' }])).toContain('bad field name: Bad Name');
    expect(validateCustomFields([{ name: 'x', type: 'sql' as never }])).toContain('unknown field type: sql');
    expect(validateCustomFields([{ name: 'x', type: 'text' }, { name: 'x', type: 'text' }])).toContain('duplicate field: x');
  });

  it('a family approval and a business approval are never combined', () => {
    expect(combinableApprovalScopes('family', 'office')).toBe(false);
    expect(combinableApprovalScopes('office', 'family')).toBe(false);
    expect(combinableApprovalScopes('family', 'travel')).toBe(true);
    expect(combinableApprovalScopes('office', 'startup')).toBe(true);
  });
});
