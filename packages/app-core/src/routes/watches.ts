import {
  MoneySchema,
  ObservationSchema,
  WatchSchema,
  type ApiEnvelope,
  type Observation,
  type Watch,
} from '@lifeos/contracts';
import { z } from 'zod';
import type { Repository } from '@lifeos/store';
import { runCheck } from '@lifeos/monitors';
import type { CoreRequest } from '../core.js';
import type { ErrorCode } from '../core.js';

export interface WatchRouteDeps {
  watches: Repository<Watch>;
  observations: Repository<Observation>;
  nowIso: () => string;
  newId: (prefix: string) => string;
  lookupBroker?: import('@lifeos/contracts').LookupBroker;
  receiptCostUsd: (receiptId: string) => number;
}

export const CreateWatchBodySchema = z.strictObject({
  caseId: z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
  subject: z.strictObject({
    modelNumber: z.string().min(1),
    market: z.string().regex(/^[A-Z]{2}$/),
    condition: z.enum(['new', 'used', 'refurbished']),
  }),
  target: MoneySchema,
  everyHours: z.number().int().min(1),
  limits: z.strictObject({
    callsPerDay: z.number().int().min(1),
    totalSpendUsd: z.number().min(0),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
});

export const PatchWatchBodySchema = z.strictObject({
  target: MoneySchema.optional(),
  state: z.enum(['active', 'paused', 'stopped']).optional(),
  expectedRevision: z.number().int().min(1),
});

function ok(data: unknown): ApiEnvelope {
  return { success: true, data, error: null, meta: {} } as ApiEnvelope;
}

function fail(code: ErrorCode, message: string): ApiEnvelope {
  return { success: false, data: null, error: { code, message, fields: {} }, meta: {} } as ApiEnvelope;
}

export async function createWatch(req: CoreRequest, deps: WatchRouteDeps): Promise<ApiEnvelope> {
  const parsed = CreateWatchBodySchema.safeParse(req.body);
  if (!parsed.success) return fail('VALIDATION_FAILED', parsed.error.message);
  const now = deps.nowIso();
  const watch: Watch = WatchSchema.parse({
    id: deps.newId('watch'),
    caseId: parsed.data.caseId,
    subject: parsed.data.subject,
    target: parsed.data.target,
    everyHours: parsed.data.everyHours,
    limits: parsed.data.limits,
    state: 'active',
    nextAttemptAt: now,
    lastCheckedAt: null,
    alertFingerprint: null,
    vaultId: req.context.vaultId,
    revision: 1,
    createdAt: now,
    updatedAt: now,
  });
  const stored = await deps.watches.create(watch, { requestId: req.context.requestId });
  if (!stored.ok) return fail('INTERNAL', stored.error ?? 'write failed');
  return ok(stored.value);
}

export async function patchWatch(req: CoreRequest, id: string, deps: WatchRouteDeps): Promise<ApiEnvelope> {
  const parsed = PatchWatchBodySchema.safeParse(req.body);
  if (!parsed.success) return fail('VALIDATION_FAILED', parsed.error.message);
  const existing = await deps.watches.findById(req.context.vaultId, id);
  if (!existing) return fail('NOT_FOUND', 'watch not found');
  const now = deps.nowIso();
  const next: Watch = {
    ...existing,
    ...(parsed.data.target !== undefined ? { target: parsed.data.target } : {}),
    ...(parsed.data.state !== undefined ? { state: parsed.data.state } : {}),
    updatedAt: now,
  };
  const stored = await deps.watches.update(next, {
    requestId: req.context.requestId,
    expectedRevision: parsed.data.expectedRevision,
  });
  if (!stored.ok) return fail('CONFLICT_STALE_REVISION', stored.error ?? 'stale revision');
  return ok(stored.value);
}

export async function checkWatch(req: CoreRequest, id: string, deps: WatchRouteDeps): Promise<ApiEnvelope> {
  if (deps.lookupBroker === undefined) return fail('NOT_SET_UP', 'lookup broker not configured');
  const existing = await deps.watches.findById(req.context.vaultId, id);
  if (!existing) return fail('NOT_FOUND', 'watch not found');
  const outcome = await runCheck(existing, new Date(deps.nowIso()), {
    broker: deps.lookupBroker,
    callsToday: 0,
    spentUsd: 0,
    idempotencyKey: req.context.requestId,
    runId: deps.newId('run'),
    receiptCostUsd: deps.receiptCostUsd,
  });
  const stored = await deps.watches.update(outcome.watch, {
    requestId: `${req.context.requestId}:watch`,
    expectedRevision: existing.revision,
  });
  if (!stored.ok) return fail('CONFLICT_STALE_REVISION', stored.error ?? 'stale revision');
  if (outcome.observation === null) {
    return fail('SOURCE_UNAVAILABLE', 'source returned no usable price; last dated value stays marked stale');
  }
  const observation: Observation = ObservationSchema.parse({
    id: deps.newId('obs'),
    watchId: existing.id,
    price: outcome.observation.price,
    delivered: null,
    inStock: null,
    observedAt: outcome.observation.at,
    sourceEndpoint: outcome.observation.sourceEndpoint,
    costUsd: outcome.observation.costUsd,
    runId: outcome.observation.runId,
    vaultId: req.context.vaultId,
  });
  const saved = await deps.observations.create(observation, { requestId: `${req.context.requestId}:obs` });
  if (!saved.ok) return fail('INTERNAL', saved.error ?? 'write failed');
  return ok(saved.value);
}
