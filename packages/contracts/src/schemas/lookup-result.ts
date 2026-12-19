import { z } from 'zod';

export const LookupResultSchema = z.strictObject({
  "status": z.enum(["ok", "no_result", "blocked_cap", "above_cost_cap", "not_set_up", "credit_used_up", "timeout_stale", "rate_limited", "endpoint_retired", "failed"]),
  "items": z.array(z.unknown()),
  "observedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "fromCache": z.boolean(),
  "endpointUsed": z.string().min(1).optional(),
  "receiptId": z.string().regex(/^call_[0-9A-HJKMNP-TV-Z]{26}$/).optional(),
  "retryAfterSeconds": z.number().int().min(0).optional(),
});

export type LookupResult = z.infer<typeof LookupResultSchema>;
