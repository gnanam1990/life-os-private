import { z } from 'zod';
import { MoneySchema } from './money.js';

export const ScenarioSchema = z.strictObject({
  "id": z.string().regex(/^scn_[0-9A-HJKMNP-TV-Z]{26}$/),
  "caseId": z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
  "optionId": z.string().regex(/^[a-z][a-z0-9_]*$/),
  "removedComponentIds": z.array(z.string().regex(/^comp_[0-9A-HJKMNP-TV-Z]{26}$/)),
  "remaining": z.union([
    MoneySchema,
    z.null()
  ]),
  "state": z.enum(["fits", "fits_tight", "shortfall", "incomplete", "stale"]),
  "withdrawnReason": z.union([
    z.string().min(1),
    z.null()
  ]),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Scenario = z.infer<typeof ScenarioSchema>;
