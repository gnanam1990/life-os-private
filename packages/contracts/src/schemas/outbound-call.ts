import { z } from 'zod';

export const OutboundCallSchema = z.strictObject({
  "id": z.string().regex(/^call_[0-9A-HJKMNP-TV-Z]{26}$/),
  "caseId": z.union([
    z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
    z.null()
  ]),
  "destination": z.enum(["monid", "model", "map_tiles"]),
  "provider": z.string().min(1),
  "endpoint": z.string().min(1),
  "fieldsSent": z.array(z.string().min(1)),
  "notSent": z.array(z.string().min(1)),
  "at": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "latencyMs": z.number().int().min(0),
  "billedCostUsd": z.union([
    z.number().min(0),
    z.null()
  ]),
  "runId": z.string().min(1),
  // Which subsystem placed the call, e.g. "watch:watch_..."; optional and additive.
  "purpose": z.string().min(1).optional(),
  // The model a model call named ("lifeos-screen"), so the Receipt can say it; optional and additive.
  "model": z.string().min(1).optional(),
  "status": z.enum(["ok", "no_result", "blocked_cap", "above_cost_cap", "not_set_up", "credit_used_up", "timeout_stale", "rate_limited", "endpoint_retired", "failed"]),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
});

export type OutboundCall = z.infer<typeof OutboundCallSchema>;
