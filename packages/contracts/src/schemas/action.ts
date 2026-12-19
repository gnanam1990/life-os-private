import { z } from 'zod';

export const ActionSchema = z.strictObject({
  "id": z.string().regex(/^act_[0-9A-HJKMNP-TV-Z]{26}$/),
  "caseId": z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
  "level": z.enum(["observe", "suggest", "limited_delegation", "external_commitment", "restricted"]),
  "kind": z.string().min(1),
  "state": z.enum(["prepared", "awaiting_approval", "expired", "rejected", "authorized", "sending", "unknown", "verifying", "human_review", "verified", "outcome_due", "closed"]),
  "proposalHash": z.string().regex(/^[0-9a-f]{64}$/),
  "target": z.string().min(1),
  "authorisedFields": z.array(z.string().min(1)),
  "expiresAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "idempotencyKey": z.string().min(1),
  "providerRef": z.union([
    z.string().min(1),
    z.null()
  ]),
  "evidenceIds": z.array(z.string().regex(/^ev_[0-9A-HJKMNP-TV-Z]{26}$/)),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "workspaceId": z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Action = z.infer<typeof ActionSchema>;
