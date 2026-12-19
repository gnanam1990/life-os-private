import { z } from 'zod';

export const MonitorSchema = z.strictObject({
  "id": z.string().regex(/^mon_[0-9A-HJKMNP-TV-Z]{26}$/),
  "workspaceId": z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
  "kind": z.enum(["price_watch", "charge_mismatch", "refund", "renewal", "receivables", "household", "trip", "asset", "factory", "office", "portfolio", "other_roles"]),
  "rule": z.string().min(1),
  "cooldownHours": z.number().int().min(0),
  "lastImportAt": z.union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
    z.null()
  ]),
  "state": z.string().min(1),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Monitor = z.infer<typeof MonitorSchema>;
