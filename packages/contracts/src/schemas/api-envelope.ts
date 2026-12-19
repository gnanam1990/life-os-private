import { z } from 'zod';
import { ErrorSchema } from './error.js';

export const ApiEnvelopeSchema = z.union([
  z.strictObject({
  "success": z.literal(true),
  "data": z.unknown(),
  "error": z.null(),
  "meta": z.strictObject({
    "revision": z.number().int().min(1).optional(),
    "replayed": z.boolean().optional(),
    "total": z.number().int().min(0).optional(),
    "cursor": z.string().min(1).optional(),
}),
}),
  z.strictObject({
  "success": z.literal(false),
  "data": z.null(),
  "error": ErrorSchema,
  "meta": z.strictObject({

}),
})
]);

export type ApiEnvelope = z.infer<typeof ApiEnvelopeSchema>;
