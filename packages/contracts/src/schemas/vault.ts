import { z } from 'zod';

export const VaultSchema = z.strictObject({
  "id": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "name": z.string().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "schemaVersion": z.number().int().min(1),
});

export type Vault = z.infer<typeof VaultSchema>;
