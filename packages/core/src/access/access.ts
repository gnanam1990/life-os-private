import type { Grant, Profile, Workspace } from '@lifeos/contracts';
import type { WorkspaceName } from '../templates/templates.js';

// Roles as a permission matrix (plan §24). Denial happens before retrieval.

export type Role = Profile['role'];

export type Permission =
  | 'create_case'
  | 'decide'
  | 'approve'
  | 'operate_monitor'
  | 'view_amounts'
  | 'export'
  | 'manage_grants'
  | 'manage_vault'
  | 'provider_actions';

export const PERMISSIONS: Readonly<Record<Role, readonly Permission[]>> = {
  owner: ['create_case', 'decide', 'approve', 'operate_monitor', 'view_amounts', 'export', 'manage_grants', 'manage_vault', 'provider_actions'],
  member: ['create_case', 'decide', 'view_amounts'],
  approver: ['approve', 'view_amounts'],
  operator: ['operate_monitor', 'view_amounts'],
  viewer: ['view_amounts'],
  auditor: ['export'],
};

export function can(profile: Profile, permission: Permission): boolean {
  // A child profile has no financial credentials and no provider actions.
  if (profile.isChild && (permission === 'provider_actions' || permission === 'manage_vault' || permission === 'export')) {
    return false;
  }
  return PERMISSIONS[profile.role].includes(permission);
}

// Grants: source workspace, target, one field, a purpose, an expiry.

export function grantActive(grant: Grant, nowIso: string): boolean {
  if (grant.revokedAt !== null) return false;
  return nowIso < grant.expiresAt;
}

// An expired grant behaves like no grant.
export function fieldGranted(
  grants: readonly Grant[],
  fromWorkspaceId: string,
  toWorkspaceId: string,
  field: string,
  nowIso: string,
): boolean {
  return grants.some(
    (g) =>
      g.fromWorkspaceId === fromWorkspaceId &&
      g.toWorkspaceId === toWorkspaceId &&
      g.field === field &&
      grantActive(g, nowIso),
  );
}

// The context broker issues a short-lived context holding only the granted
// fields. A denied read returns nothing — covering search, counts and
// notifications alike, because it fails before retrieval.
export interface IssuedContext {
  targetWorkspaceId: string;
  fields: Readonly<Record<string, unknown>>;
  expiresAt: string;
}

export function brokerContext(
  grants: readonly Grant[],
  source: { workspaceId: string; fields: Readonly<Record<string, unknown>> },
  targetWorkspaceId: string,
  nowIso: string,
  ttlSeconds: number,
): IssuedContext {
  const out: Record<string, unknown> = {};
  let latestExpiry = nowIso;
  for (const grant of grants) {
    if (grant.fromWorkspaceId !== source.workspaceId) continue;
    if (grant.toWorkspaceId !== targetWorkspaceId) continue;
    if (!grantActive(grant, nowIso)) continue;
    if (!(grant.field in source.fields)) continue;
    out[grant.field] = source.fields[grant.field];
    if (grant.expiresAt > latestExpiry) latestExpiry = grant.expiresAt;
  }
  const ttlEnd = new Date(Date.parse(nowIso) + ttlSeconds * 1000).toISOString();
  return {
    targetWorkspaceId,
    fields: out,
    expiresAt: ttlEnd < latestExpiry ? ttlEnd : latestExpiry,
  };
}

// Revoking a grant invalidates what was derived from it and returns the list.
export interface DerivedRef {
  kind: 'plan' | 'alert';
  id: string;
  grantId: string;
}

export function revokeGrant(grant: Grant, derived: readonly DerivedRef[], nowIso: string): {
  grant: Grant;
  invalidatedPlans: readonly string[];
  invalidatedAlerts: readonly string[];
} {
  const affected = derived.filter((d) => d.grantId === grant.id);
  return {
    grant: { ...grant, revokedAt: nowIso, revision: grant.revision + 1, updatedAt: nowIso },
    invalidatedPlans: affected.filter((d) => d.kind === 'plan').map((d) => d.id),
    invalidatedAlerts: affected.filter((d) => d.kind === 'alert').map((d) => d.id),
  };
}

// Workspace creation: from one of the seventeen templates, or custom from a
// fixed set of field types validated in code. It starts empty, nothing granted.
export const CUSTOM_FIELD_TYPES = ['text', 'money', 'date', 'interval', 'reference', 'flag'] as const;
export type CustomFieldType = (typeof CUSTOM_FIELD_TYPES)[number];

export interface CustomFieldDef {
  name: string;
  type: CustomFieldType;
}

export function validateCustomFields(fields: readonly CustomFieldDef[]): readonly string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const field of fields) {
    if (!/^[a-z][a-z0-9_]*$/.test(field.name)) errors.push(`bad field name: ${field.name}`);
    if (seen.has(field.name)) errors.push(`duplicate field: ${field.name}`);
    seen.add(field.name);
    if (!CUSTOM_FIELD_TYPES.includes(field.type)) errors.push(`unknown field type: ${field.type}`);
  }
  return errors;
}

// A family approval and a business approval are never combined.
export function combinableApprovalScopes(a: WorkspaceName, b: WorkspaceName): boolean {
  const family = new Set<WorkspaceName>(['family', 'home', 'personal', 'events', 'travel', 'education', 'health', 'shopping', 'subscriptions', 'vehicles', 'property']);
  const business = new Set<WorkspaceName>(['office', 'startup', 'industry', 'trading', 'developer', 'finance']);
  if (family.has(a) && business.has(b)) return false;
  if (business.has(a) && family.has(b)) return false;
  return true;
}

export type { Workspace };
