import { z } from 'zod';
import { MoneySchema } from './money.js';

export const LedgerEntrySchema = z.strictObject({
  "id": z.string().regex(/^led_[0-9A-HJKMNP-TV-Z]{26}$/),
  "accountRef": z.string().min(1),
  "postedDate": z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  "amount": MoneySchema,
  "direction": z.enum(["debit", "credit"]),
  "status": z.enum(["pending", "posted", "reversed", "refunded"]),
  "providerRef": z.union([
    z.string().min(1),
    z.null()
  ]),
  "sourceId": z.string().regex(/^src_[0-9A-HJKMNP-TV-Z]{26}$/),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "workspaceId": z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type LedgerEntry = z.infer<typeof LedgerEntrySchema>;
