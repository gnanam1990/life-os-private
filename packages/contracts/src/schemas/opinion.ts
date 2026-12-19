import { z } from 'zod';

export const OpinionSchema = z.strictObject({
  "caseId": z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
  "kind": z.enum(["mirror", "advisor", "challenger"]),
  "stance": z.string().regex(/^[a-z][a-z0-9_]*$/),
  "reasons": z.array(z.string().min(1)).max(3),
  "evidenceIds": z.array(z.string().regex(/^ev_[0-9A-HJKMNP-TV-Z]{26}$/)),
  "abstained": z.boolean(),
  "comparableCount": z.number().int().min(0),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
});

export type Opinion = z.infer<typeof OpinionSchema>;
