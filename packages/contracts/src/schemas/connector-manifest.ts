import { z } from 'zod';
import { MoneySchema } from './money.js';

export const ConnectorManifestSchema = z.strictObject({
  "organisation": z.string().min(1),
  "scopes": z.array(z.string().min(1)),
  "outgoingFields": z.array(z.string().min(1)),
  "storedFields": z.array(z.string().min(1)),
  "costPerCall": MoneySchema,
  "revokeUrl": z.string().regex(new RegExp("^https://")),
});

export type ConnectorManifest = z.infer<typeof ConnectorManifestSchema>;
