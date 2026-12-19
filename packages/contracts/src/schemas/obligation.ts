import { z } from 'zod';
import { MoneySchema } from './money.js';

export const ObligationSchema = z.strictObject({
  "id": z.string().regex(/^obl_[0-9A-HJKMNP-TV-Z]{26}$/),
  "caseId": z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
  "counterparty": z.string().min(1),
  "amountDue": MoneySchema,
  "dueDate": z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  "closure": z.enum(["verified", "owner_reported", "denied", "withdrawn", "unresolved"]),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "workspaceId": z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Obligation = z.infer<typeof ObligationSchema>;
