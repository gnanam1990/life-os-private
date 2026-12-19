import { z } from 'zod';

export const CaseDescriptionSchema = z.strictObject({
  "case": z.strictObject({
    "id": z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
    "type": z.enum(["repair_or_replace", "buy_or_wait", "renew_or_cancel", "recover_money", "book_or_hold", "resolve_conflict", "review_judgement"]),
    "market": z.string().regex(/^[A-Z]{2}$/),
    "asset": z.strictObject({
      "kind": z.string().min(1),
      "brand": z.string().min(1),
      "model": z.string().min(1),
  }),
}),
  "options": z.array(z.strictObject({
    "id": z.string().regex(/^[a-z][a-z0-9_]*$/),
    "state": z.enum(["fits", "fits_tight", "shortfall", "incomplete", "stale"]),
})),
  "rule_of_thumb": z.string().regex(/^[a-z][a-z0-9_]*$/).optional(),
  "watch": z.strictObject({
    "id": z.string().regex(/^watch_[0-9A-HJKMNP-TV-Z]{26}$/),
    "state": z.enum(["active", "paused", "stopped", "capped", "target_met"]),
}).optional(),
  "offers": z.array(z.strictObject({
    "id": z.string().regex(/^offer_[0-9A-HJKMNP-TV-Z]{26}$/),
    "source": z.string().regex(/^[a-z][a-z0-9_]*$/),
    "match": z.enum(["exact", "possible"]),
    "label": z.enum(["observed", "owner_entered", "estimated", "missing", "stale"]),
})),
  "shops": z.array(z.strictObject({
    "id": z.string().regex(/^shop_[0-9A-HJKMNP-TV-Z]{26}$/),
    "rating_band": z.string().regex(/^[a-z][a-z0-9_]*$/),
})),
  "evidence": z.array(z.strictObject({
    "id": z.string().regex(/^ev_[0-9A-HJKMNP-TV-Z]{26}$/),
    "kind": z.enum(["invoice", "owner_quote", "listing", "review_theme", "sold_listing", "statement_row", "message", "manual"]),
    "text": z.string().regex(/^[^$€£₹¥]*$/),
    "untrusted": z.boolean(),
})),
  "missing": z.array(z.string().regex(/^[a-z][a-z0-9_]*$/)),
  "locked": z.array(z.string().regex(/^[a-z][a-z0-9_]*$/)),
  "mirror": z.strictObject({
    "status": z.string().regex(/^[a-z][a-z0-9_]*$/),
}),
  "advisor": z.strictObject({
    "stance": z.string().regex(/^[a-z][a-z0-9_]*$/),
}),
  "challenger": z.strictObject({
    "stance": z.string().regex(/^[a-z][a-z0-9_]*$/),
}),
});

export type CaseDescription = z.infer<typeof CaseDescriptionSchema>;
