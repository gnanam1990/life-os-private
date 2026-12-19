import { z } from 'zod';

export const RepairShopSchema = z.strictObject({
  "id": z.string().regex(/^shop_[0-9A-HJKMNP-TV-Z]{26}$/),
  "caseId": z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
  "name": z.string().min(1),
  "rating": z.union([
    z.number().min(0),
    z.null()
  ]),
  "reviewCount": z.union([
    z.number().int().min(0),
    z.null()
  ]),
  "distanceKm": z.union([
    z.number().min(0),
    z.null()
  ]),
  "sourceEndpoint": z.string().min(1),
  "fetchedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "runId": z.string().min(1),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
});

export type RepairShop = z.infer<typeof RepairShopSchema>;
