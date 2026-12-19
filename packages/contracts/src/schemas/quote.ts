import { z } from 'zod';
import { MoneySchema } from './money.js';

export const QuoteSchema = z.strictObject({
  "id": z.string().regex(/^quote_[0-9A-HJKMNP-TV-Z]{26}$/),
  "caseId": z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
  "amount": MoneySchema,
  "includes": z.array(z.string().min(1)),
  "validUntil": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "evidenceId": z.union([
    z.string().regex(/^ev_[0-9A-HJKMNP-TV-Z]{26}$/),
    z.null()
  ]),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Quote = z.infer<typeof QuoteSchema>;
