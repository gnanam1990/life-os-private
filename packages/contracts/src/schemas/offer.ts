import { z } from 'zod';
import { LabeledMoneySchema } from './labeled-money.js';

export const OfferSchema = z.strictObject({
  "id": z.string().regex(/^offer_[0-9A-HJKMNP-TV-Z]{26}$/),
  "caseId": z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
  "title": z.string().min(1),
  "price": LabeledMoneySchema,
  "delivery": LabeledMoneySchema,
  "installation": LabeledMoneySchema,
  "discount": LabeledMoneySchema,
  "seller": z.string().min(1),
  "condition": z.enum(["new", "used", "refurbished", "unknown"]),
  "rating": z.union([
    z.number().min(0),
    z.null()
  ]),
  "reviewCount": z.union([
    z.number().int().min(0),
    z.null()
  ]),
  "url": z.string().regex(new RegExp("^https?://")),
  "match": z.enum(["exact", "possible"]),
  "excluded": z.boolean(),
  "sourceEndpoint": z.string().min(1),
  "fetchedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "runId": z.string().min(1),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Offer = z.infer<typeof OfferSchema>;
