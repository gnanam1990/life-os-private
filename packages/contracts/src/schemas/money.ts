import { z } from 'zod';

export const MoneySchema = z.strictObject({
  "amountMinor": z.number().int(),
  "currency": z.string().regex(/^[A-Z]{3}$/),
});

export type Money = z.infer<typeof MoneySchema>;
