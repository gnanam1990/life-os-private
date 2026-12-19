import { z } from 'zod';

export const GrantSchema = z.strictObject({
  "id": z.string().regex(/^grant_[0-9A-HJKMNP-TV-Z]{26}$/),
  "fromWorkspaceId": z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
  "toWorkspaceId": z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
  "field": z.string().min(1),
  "purpose": z.string().min(1),
  "expiresAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "revokedAt": z.union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
    z.null()
  ]),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Grant = z.infer<typeof GrantSchema>;
