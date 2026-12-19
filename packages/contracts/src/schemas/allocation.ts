import { z } from 'zod';
import { MoneySchema } from './money.js';

export const AllocationSchema = z.strictObject({
  "id": z.string().regex(/^alloc_[0-9A-HJKMNP-TV-Z]{26}$/),
  "ledgerEntryId": z.string().regex(/^led_[0-9A-HJKMNP-TV-Z]{26}$/),
  "obligationId": z.string().regex(/^obl_[0-9A-HJKMNP-TV-Z]{26}$/),
  "amount": MoneySchema,
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "workspaceId": z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
});

export type Allocation = z.infer<typeof AllocationSchema>;
