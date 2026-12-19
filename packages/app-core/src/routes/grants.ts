import { GrantSchema, type ApiEnvelope, type Grant } from '@lifeos/contracts';
import { z } from 'zod';
import type { Repository } from '@lifeos/store';
import { revokeGrant, type DerivedRef } from '@lifeos/core';
import type { CoreRequest, ErrorCode } from '../core.js';

export interface GrantRouteDeps {
  grants: Repository<Grant>;
  workspacesExist: (vaultId: string, ids: readonly string[]) => Promise<boolean>;
  derivedFor: (grantId: string) => Promise<readonly DerivedRef[]>;
  nowIso: () => string;
  newId: (prefix: string) => string;
}

export const CreateGrantBodySchema = z.strictObject({
  fromWorkspaceId: z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
  toWorkspaceId: z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
  field: z.string().regex(/^[a-z][a-z0-9_]*$/),
  purpose: z.string().min(1),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

function ok(data: unknown): ApiEnvelope {
  return { success: true, data, error: null, meta: {} } as ApiEnvelope;
}

function fail(code: ErrorCode, message: string): ApiEnvelope {
  return { success: false, data: null, error: { code, message, fields: {} }, meta: {} } as ApiEnvelope;
}

// Nothing is granted by default: a grant exists only through this route.
export async function createGrant(req: CoreRequest, deps: GrantRouteDeps): Promise<ApiEnvelope> {
  const parsed = CreateGrantBodySchema.safeParse(req.body);
  if (!parsed.success) return fail('VALIDATION_FAILED', parsed.error.message);
  if (parsed.data.expiresAt <= deps.nowIso()) return fail('VALIDATION_FAILED', 'expiry must be in the future');
  const exist = await deps.workspacesExist(req.context.vaultId, [parsed.data.fromWorkspaceId, parsed.data.toWorkspaceId]);
  if (!exist) return fail('NOT_FOUND', 'workspace not found');
  const now = deps.nowIso();
  const grant: Grant = GrantSchema.parse({
    id: deps.newId('grant'),
    fromWorkspaceId: parsed.data.fromWorkspaceId,
    toWorkspaceId: parsed.data.toWorkspaceId,
    field: parsed.data.field,
    purpose: parsed.data.purpose,
    expiresAt: parsed.data.expiresAt,
    revokedAt: null,
    vaultId: req.context.vaultId,
    revision: 1,
    createdAt: now,
    updatedAt: now,
  });
  const stored = await deps.grants.create(grant, { requestId: req.context.requestId });
  if (!stored.ok) return fail('INTERNAL', stored.error ?? 'write failed');
  return ok(stored.value);
}

export async function deleteGrant(req: CoreRequest, id: string, deps: GrantRouteDeps): Promise<ApiEnvelope> {
  const existing = await deps.grants.findById(req.context.vaultId, id);
  if (!existing) return fail('NOT_FOUND', 'grant not found');
  const derived = await deps.derivedFor(id);
  const result = revokeGrant(existing, derived, deps.nowIso());
  const stored = await deps.grants.update(result.grant, {
    requestId: `${req.context.requestId}:grant`,
    expectedRevision: existing.revision,
  });
  if (!stored.ok) return fail('CONFLICT_STALE_REVISION', stored.error ?? 'stale revision');
  return ok({ invalidatedPlans: [...result.invalidatedPlans], invalidatedAlerts: [...result.invalidatedAlerts] });
}
