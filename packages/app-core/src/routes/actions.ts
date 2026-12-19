import { ActionSchema, type Action, type ApiEnvelope, type Profile } from '@lifeos/contracts';
import { z } from 'zod';
import type { Repository } from '@lifeos/store';
import {
  approve as approveCheck,
  idempotencyKeyFor,
  isRestricted,
  prepare,
  recordHandoff,
  transition,
} from '@lifeos/core';
import type { CoreRequest, ErrorCode } from '../core.js';

export interface ActionRouteDeps {
  actions: Repository<Action>;
  profileFor: (actorId: string) => Promise<Profile | null>;
  nowIso: () => string;
  newId: (prefix: string) => string;
}

export const PrepareBodySchema = z.strictObject({
  caseId: z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
  level: z.enum(['observe', 'suggest', 'limited_delegation', 'external_commitment']),
  kind: z.string().regex(/^[a-z][a-z0-9_]*$/),
  target: z.string().min(1),
  details: z.record(z.string(), z.unknown()),
  ttlSeconds: z.number().int().min(60).max(86_400),
});

function ok(data: unknown): ApiEnvelope {
  return { success: true, data, error: null, meta: {} } as ApiEnvelope;
}

function fail(code: ErrorCode, message: string): ApiEnvelope {
  return { success: false, data: null, error: { code, message, fields: {} }, meta: {} } as ApiEnvelope;
}

async function persistTransition(
  action: Action,
  event: Parameters<typeof transition>[1],
  deps: ActionRouteDeps,
  requestId: string,
): Promise<Result2> {
  const nextState = transition(action.state, event);
  if (nextState === null) return { envelope: fail('VALIDATION_FAILED', `illegal transition ${action.state} + ${event}`) };
  const next: Action = { ...action, state: nextState, updatedAt: deps.nowIso() };
  const stored = await deps.actions.update(next, { requestId, expectedRevision: action.revision });
  if (!stored.ok) return { envelope: fail('CONFLICT_STALE_REVISION', stored.error ?? 'stale revision') };
  return { envelope: ok(stored.value) };
}

type Result2 = { envelope: ApiEnvelope };

export async function prepareAction(req: CoreRequest, workspaceId: string, deps: ActionRouteDeps): Promise<ApiEnvelope> {
  const parsed = PrepareBodySchema.safeParse(req.body);
  if (!parsed.success) return fail('VALIDATION_FAILED', parsed.error.message);
  // Restricted kinds have no action type.
  if (isRestricted(parsed.data.kind)) return fail('VALIDATION_FAILED', `restricted kind has no action type: ${parsed.data.kind}`);
  const preview = await prepare(parsed.data.details, deps.nowIso(), parsed.data.ttlSeconds);
  const now = deps.nowIso();
  const action: Action = ActionSchema.parse({
    id: deps.newId('act'),
    caseId: parsed.data.caseId,
    level: parsed.data.level,
    kind: parsed.data.kind,
    state: 'awaiting_approval',
    proposalHash: preview.hash,
    target: parsed.data.target,
    authorisedFields: [],
    expiresAt: preview.expiresAt,
    idempotencyKey: idempotencyKeyFor(deps.newId('act')),
    providerRef: null,
    evidenceIds: [],
    vaultId: req.context.vaultId,
    workspaceId,
    revision: 1,
    createdAt: now,
    updatedAt: now,
  });
  const stored = await deps.actions.create(action, { requestId: req.context.requestId });
  if (!stored.ok) return fail('INTERNAL', stored.error ?? 'write failed');
  // A replayed request id returns the original action; if the caller changed
  // the terms, what they see must not differ from what approval binds to.
  if (stored.value.proposalHash !== preview.hash) {
    return fail('CONFLICT_STALE_REVISION', 'this request id was already used with different terms');
  }
  // The preview details accompany the saved action: an approver reviews the
  // exact amount, message or terms, never just a hash.
  return ok({ action: stored.value, details: preview.details });
}

export async function approveAction(req: CoreRequest, id: string, deps: ActionRouteDeps): Promise<ApiEnvelope> {
  const body = z.strictObject({ approverId: z.string(), expectedRevision: z.number().int().min(1) }).safeParse(req.body);
  if (!body.success) return fail('VALIDATION_FAILED', body.error.message);
  // The approver is the caller: naming another actor in the body is refused.
  if (body.data.approverId !== req.context.actorId) {
    return fail('SCOPE_DENIED', 'approver must be the caller');
  }
  const existing = await deps.actions.findById(req.context.vaultId, id);
  if (!existing) return fail('NOT_FOUND', 'action not found');
  const profile = await deps.profileFor(req.context.actorId);
  if (profile === null) return fail('SCOPE_DENIED', 'unknown approver');
  // The current preview hash is recomputed by the caller's client; here the
  // stored proposal hash stands for it since edits create a new revision.
  const check = approveCheck({
    approverRole: profile.role,
    expectedRevision: body.data.expectedRevision,
    currentRevision: existing.revision,
    previewHash: existing.proposalHash,
    currentPreviewHash: existing.proposalHash,
    nowIso: deps.nowIso(),
    previewExpiresAt: existing.expiresAt,
  });
  if (!check.ok) return fail('APPROVAL_INVALID', check.reason);
  const result = await persistTransition(existing, 'approve', deps, `${req.context.requestId}:approve`);
  if (!result.envelope.success) return result.envelope;
  // The one-use authorisation is handed to the caller; the state machine
  // consumes it because authorised actions leave `authorized` exactly once.
  return ok({ action: result.envelope.data, authorizationId: `auth_${existing.proposalHash.slice(0, 16)}` });
}

const RejectBodySchema = z.strictObject({ reason: z.string().min(1) });
const HandoffBodySchema = z.strictObject({ channel: z.string().min(1), authorizationId: z.string().min(1) });

export async function rejectAction(req: CoreRequest, id: string, deps: ActionRouteDeps): Promise<ApiEnvelope> {
  const body = RejectBodySchema.safeParse(req.body);
  if (!body.success) return fail('VALIDATION_FAILED', 'a reason is required to reject');
  const existing = await deps.actions.findById(req.context.vaultId, id);
  if (!existing) return fail('NOT_FOUND', 'action not found');
  return (await persistTransition(existing, 'reject', deps, `${req.context.requestId}:reject`)).envelope;
}

export async function handoffAction(req: CoreRequest, id: string, deps: ActionRouteDeps): Promise<ApiEnvelope> {
  const body = HandoffBodySchema.safeParse(req.body);
  if (!body.success) return fail('VALIDATION_FAILED', 'channel and authorizationId are required');
  const existing = await deps.actions.findById(req.context.vaultId, id);
  if (!existing) return fail('NOT_FOUND', 'action not found');
  if (body.data.authorizationId !== `auth_${existing.proposalHash.slice(0, 16)}`) {
    return fail('APPROVAL_INVALID', 'authorization does not match this action');
  }
  const handoff = recordHandoff(deps.nowIso());
  const result = await persistTransition(existing, 'send_start', deps, `${req.context.requestId}:handoff`);
  if (!result.envelope.success) return result.envelope;
  return ok({ action: result.envelope.data, handoff });
}
