import { z } from 'zod';

export const ErrorSchema = z.strictObject({
  "code": z.enum(["VALIDATION_FAILED", "CONFLICT_STALE_REVISION", "NOT_FOUND", "SCOPE_DENIED", "NOT_SET_UP", "SOURCE_UNAVAILABLE", "RATE_LIMITED", "COST_CAP_EXCEEDED", "CURRENCY_MISMATCH", "MODEL_ROUTE_NONE", "LOCKED", "APPROVAL_INVALID", "INTERNAL"]),
  "message": z.string().min(1),
  "fields": z.record(z.string(), z.string()).optional(),
  "retryAfterSeconds": z.number().int().min(0).optional(),
});

export type Error = z.infer<typeof ErrorSchema>;
