import { z } from 'zod';

export const AssetSchema = z.strictObject({
  "id": z.string().regex(/^asset_[0-9A-HJKMNP-TV-Z]{26}$/),
  "caseId": z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
  "kind": z.string().min(1),
  "brand": z.string().min(1),
  "modelNumber": z.string().min(1),
  "purchaseDate": z.union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    z.null()
  ]),
  "evidenceId": z.union([
    z.string().regex(/^ev_[0-9A-HJKMNP-TV-Z]{26}$/),
    z.null()
  ]),
  "confirmed": z.boolean(),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Asset = z.infer<typeof AssetSchema>;
