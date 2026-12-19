import { z } from 'zod';

const RegionDef = z.strictObject({
  "page": z.number().int().min(1),
  "x": z.number().min(0),
  "y": z.number().min(0),
  "w": z.number().min(0),
  "h": z.number().min(0),
});

export const EvidenceSchema = z.strictObject({
  "id": z.string().regex(/^ev_[0-9A-HJKMNP-TV-Z]{26}$/),
  "kind": z.enum(["invoice", "owner_quote", "listing", "review_theme", "sold_listing", "statement_row", "message", "manual"]),
  "sourceId": z.union([
    z.string().regex(/^src_[0-9A-HJKMNP-TV-Z]{26}$/),
    z.null()
  ]),
  "digest": z.string().regex(/^[0-9a-f]{64}$/),
  "region": z.union([
    RegionDef,
    z.null()
  ]),
  "confidence": z.number().min(0),
  "label": z.enum(["observed", "owner_entered", "estimated", "missing", "stale"]),
  "observedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "untrusted": z.boolean(),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Evidence = z.infer<typeof EvidenceSchema>;
