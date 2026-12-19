import { z } from 'zod';

export const DecisionSchema = z.strictObject({
  "id": z.string().regex(/^dec_[0-9A-HJKMNP-TV-Z]{26}$/),
  "caseId": z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
  "choice": z.string().regex(/^[a-z][a-z0-9_]*$/),
  "reason": z.string().min(1),
  "checkInDate": z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  "isException": z.boolean(),
  "decidedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "outcome": z.union([
    z.string().min(1),
    z.null()
  ]),
  "outcomeDate": z.union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    z.null()
  ]),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Decision = z.infer<typeof DecisionSchema>;
