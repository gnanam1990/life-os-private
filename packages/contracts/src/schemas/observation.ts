import { z } from 'zod';
import { MoneySchema } from './money.js';

export const ObservationSchema = z.strictObject({
  "id": z.string().regex(/^obs_[0-9A-HJKMNP-TV-Z]{26}$/),
  "watchId": z.string().regex(/^watch_[0-9A-HJKMNP-TV-Z]{26}$/),
  "price": MoneySchema,
  "delivered": z.union([
    MoneySchema,
    z.null()
  ]),
  "inStock": z.union([
    z.boolean(),
    z.null()
  ]),
  "observedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "sourceEndpoint": z.string().min(1),
  "costUsd": z.number().min(0),
  "runId": z.string().min(1),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
});

export type Observation = z.infer<typeof ObservationSchema>;
