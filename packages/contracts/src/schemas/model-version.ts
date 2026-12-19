import { z } from 'zod';

export const ModelVersionSchema = z.strictObject({
  "id": z.string().min(1),
  "kind": z.string().min(1),
  "eligibleEpisodeIds": z.array(z.string().regex(/^ep_[0-9A-HJKMNP-TV-Z]{26}$/)),
  "testResults": z.array(z.string().min(1)),
  "promotedAt": z.union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
    z.null()
  ]),
  "rollbackTo": z.union([
    z.string().min(1),
    z.null()
  ]),
  "tainted": z.boolean(),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "workspaceId": z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type ModelVersion = z.infer<typeof ModelVersionSchema>;
