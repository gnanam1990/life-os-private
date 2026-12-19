import { WorkspaceSchema, type ApiEnvelope, type Workspace } from '@lifeos/contracts';
import { z } from 'zod';
import type { Repository } from '@lifeos/store';
import { validateCustomFields, type CustomFieldType } from '@lifeos/core';
import type { CoreRequest, ErrorCode } from '../core.js';

export interface WorkspaceRouteDeps {
  workspaces: Repository<Workspace>;
  nowIso: () => string;
  newId: (prefix: string) => string;
}

export const CreateWorkspaceBodySchema = z.strictObject({
  template: z.enum(['personal', 'shopping', 'subscriptions', 'finance', 'family', 'home', 'office', 'startup', 'industry', 'trading', 'travel', 'property', 'vehicles', 'health', 'education', 'events', 'developer', 'custom']),
  name: z.string().min(1),
  modelRoute: z.enum(['states_only', 'text_with_preview', 'local', 'none']),
  customFields: z.array(z.strictObject({ name: z.string(), type: z.string() })).optional(),
});

function ok(data: unknown): ApiEnvelope {
  return { success: true, data, error: null, meta: {} } as ApiEnvelope;
}

function fail(code: ErrorCode, message: string): ApiEnvelope {
  return { success: false, data: null, error: { code, message, fields: {} }, meta: {} } as ApiEnvelope;
}

// W18: a custom workspace starts empty, nothing granted, and its fields are
// validated in code — generated text is never executed.
export async function createWorkspace(req: CoreRequest, deps: WorkspaceRouteDeps): Promise<ApiEnvelope> {
  const parsed = CreateWorkspaceBodySchema.safeParse(req.body);
  if (!parsed.success) return fail('VALIDATION_FAILED', parsed.error.message);
  const fieldNames: string[] = [];
  if (parsed.data.template === 'custom') {
    const defs = (parsed.data.customFields ?? []) as readonly { name: string; type: CustomFieldType }[];
    const errors = validateCustomFields(defs);
    if (errors.length > 0) return fail('VALIDATION_FAILED', errors.join('; '));
    fieldNames.push(...defs.map((d) => d.name));
  }
  const now = deps.nowIso();
  const workspace: Workspace = WorkspaceSchema.parse({
    id: deps.newId('ws'),
    template: parsed.data.template,
    name: parsed.data.name,
    modelRoute: parsed.data.modelRoute,
    ...(fieldNames.length > 0 ? { fields: fieldNames } : {}),
    retentionDays: null,
    revision: 1,
    createdAt: now,
    updatedAt: now,
    vaultId: req.context.vaultId,
  });
  const stored = await deps.workspaces.create(workspace, { requestId: req.context.requestId });
  if (!stored.ok) return fail('INTERNAL', stored.error ?? 'write failed');
  return ok(stored.value);
}

export async function listWorkspaces(req: CoreRequest, deps: WorkspaceRouteDeps): Promise<ApiEnvelope> {
  return ok(await deps.workspaces.findAll(req.context.vaultId));
}
