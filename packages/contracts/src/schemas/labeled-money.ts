import { z } from 'zod';
import { MoneySchema } from './money.js';

export const LabeledMoneySchema = z.strictObject({
  "value": z.union([
    MoneySchema,
    z.null()
  ]),
  "label": z.enum(["observed", "owner_entered", "estimated", "missing", "stale"]),
  "observedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/).optional(),
  "evidenceId": z.string().regex(/^ev_[0-9A-HJKMNP-TV-Z]{26}$/).optional(),
});

export type LabeledMoney = z.infer<typeof LabeledMoneySchema>;
