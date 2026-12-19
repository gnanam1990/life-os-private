import { EpisodeSchema, type ApiEnvelope, type Episode } from '@lifeos/contracts';
import { z } from 'zod';
import type { Repository } from '@lifeos/store';
import { eligible, fidelityCredit, revokeEpisode } from '@lifeos/core';
import type { CoreRequest, ErrorCode } from '../core.js';

export interface EpisodeRouteDeps {
  episodes: Repository<Episode>;
  workspaceIsHealth: boolean;
  nowIso: () => string;
  newId: (prefix: string) => string;
}

function ok(data: unknown): ApiEnvelope {
  return { success: true, data, error: null, meta: {} } as ApiEnvelope;
}

function fail(code: ErrorCode, message: string): ApiEnvelope {
  return { success: false, data: null, error: { code, message, fields: {} }, meta: {} } as ApiEnvelope;
}

const DEFAULT_PERMISSIONS = { retrieval: true, evaluation: true, training: false, export: false, action_evidence: false };

// An episode is captured when the case closes with an alternatives set; here a
// case description decision point is recorded at decision time.
export async function captureEpisode(
  req: CoreRequest,
  workspaceId: string,
  deps: EpisodeRouteDeps,
  input: { caseId: string; alternatives: readonly string[] },
  flags: { containsHealth: boolean; containsCredentials: boolean; containsChildRecords: boolean; containsIdentityDocuments: boolean },
): Promise<Episode | null> {
  const isEligible = eligible({ workspace: deps.workspaceIsHealth ? 'health' : 'other', ...flags });
  const now = deps.nowIso();
  const episode: Episode = EpisodeSchema.parse({
    id: deps.newId('ep'),
    caseId: input.caseId,
    alternatives: [...input.alternatives],
    firstChoice: null,
    finalChoice: null,
    changeReason: null,
    expectedOutcome: null,
    observedOutcome: null,
    permissions: DEFAULT_PERMISSIONS,
    eligible: isEligible,
    revokedAt: null,
    vaultId: req.context.vaultId,
    workspaceId,
    revision: 1,
    createdAt: now,
    updatedAt: now,
  });
  const stored = await deps.episodes.create(episode, { requestId: req.context.requestId + ':episode' });
  return stored.ok ? stored.value : null;
}

async function patchEpisode(
  req: CoreRequest,
  id: string,
  deps: EpisodeRouteDeps,
  apply: (episode: Episode) => Episode,
  suffix: string,
): Promise<ApiEnvelope> {
  const existing = await deps.episodes.findById(req.context.vaultId, id);
  if (!existing) return fail('NOT_FOUND', 'episode not found');
  if (existing.revokedAt !== null) return fail('VALIDATION_FAILED', 'episode revoked');
  const next = apply(existing);
  const stored = await deps.episodes.update(next, { requestId: `${req.context.requestId}:${suffix}`, expectedRevision: existing.revision });
  if (!stored.ok) return fail('CONFLICT_STALE_REVISION', stored.error ?? 'stale revision');
  return ok(stored.value);
}

export async function firstChoice(req: CoreRequest, id: string, deps: EpisodeRouteDeps): Promise<ApiEnvelope> {
  const body = z.strictObject({ firstChoice: z.string().min(1) }).safeParse(req.body);
  if (!body.success) return fail('VALIDATION_FAILED', body.error.message);
  const result = await patchEpisode(req, id, deps, (ep) => ({ ...ep, firstChoice: body.data.firstChoice, updatedAt: deps.nowIso() }), 'first');
  if (!result.success) return result;
  // No sealed prediction store exists yet, so the honest evaluation result is
  // an unscored one: fidelity is excluded_skipped until a prediction was sealed.
  return ok({ episode: result.data, evaluation: { fidelity: fidelityCredit(null, deps.nowIso(), null), scored: false } });
}

export async function finalChoice(req: CoreRequest, id: string, deps: EpisodeRouteDeps): Promise<ApiEnvelope> {
  const body = z
    .strictObject({ finalChoice: z.string().min(1), changeReason: z.string().min(1).optional(), reviewDate: z.string() })
    .safeParse(req.body);
  if (!body.success) return fail('VALIDATION_FAILED', body.error.message);
  return patchEpisode(
    req,
    id,
    deps,
    (ep) => ({
      ...ep,
      finalChoice: body.data.finalChoice,
      changeReason: body.data.changeReason ?? null,
      reviewDate: body.data.reviewDate,
      updatedAt: deps.nowIso(),
    }),
    'final',
  );
}

export async function listEpisodes(req: CoreRequest, deps: EpisodeRouteDeps): Promise<ApiEnvelope> {
  const all = await deps.episodes.findAll(req.context.vaultId);
  return ok(all.filter((ep) => ep.revokedAt === null));
}

const PatchEpisodeSchema = z.strictObject({
  permissions: z
    .strictObject({
      retrieval: z.boolean(),
      evaluation: z.boolean(),
      training: z.boolean(),
      export: z.boolean(),
      action_evidence: z.boolean(),
    })
    .optional(),
  expectedOutcome: z.string().min(1).optional(),
  observedOutcome: z.string().min(1).optional(),
});

export async function patchMemoryEpisode(req: CoreRequest, id: string, deps: EpisodeRouteDeps): Promise<ApiEnvelope> {
  const body = PatchEpisodeSchema.safeParse(req.body);
  if (!body.success) return fail('VALIDATION_FAILED', body.error.message);
  return patchEpisode(
    req,
    id,
    deps,
    (ep) => ({
      ...ep,
      permissions: body.data.permissions ?? ep.permissions,
      expectedOutcome: body.data.expectedOutcome ?? ep.expectedOutcome,
      observedOutcome: body.data.observedOutcome ?? ep.observedOutcome,
      updatedAt: deps.nowIso(),
    }),
    'patch',
  );
}

const PERMISSION_KEYS = ['retrieval', 'evaluation', 'training', 'export', 'action_evidence'] as const;

export async function revokeMemoryEpisode(req: CoreRequest, id: string, deps: EpisodeRouteDeps): Promise<ApiEnvelope> {
  const body = z.strictObject({ permissions: z.array(z.enum(PERMISSION_KEYS)) }).safeParse(req.body);
  if (!body.success) return fail('VALIDATION_FAILED', 'permissions must name valid permission keys');
  const existing = await deps.episodes.findById(req.context.vaultId, id);
  if (!existing) return fail('NOT_FOUND', 'episode not found');
  const now = deps.nowIso();
  // Only the requested permissions are revoked. Revoking retrieval closes the
  // episode entirely; anything else leaves the rest of the memory usable.
  const permissions = { ...existing.permissions };
  for (const key of body.data.permissions) permissions[key] = false;
  const fullyRevoked = body.data.permissions.includes('retrieval');
  const stored = await deps.episodes.update(
    { ...existing, permissions, revokedAt: fullyRevoked ? now : existing.revokedAt, updatedAt: now },
    { requestId: `${req.context.requestId}:revoke`, expectedRevision: existing.revision },
  );
  if (!stored.ok) return fail('CONFLICT_STALE_REVISION', stored.error ?? 'stale revision');
  // Derived indexes and adapter records live in the learning integration;
  // none exist yet, so the report is empty but complete.
  const report = revokeEpisode(id, [], []);
  return ok(report);
}
