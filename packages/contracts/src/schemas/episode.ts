import { z } from 'zod';

export const EpisodeSchema = z.strictObject({
  "id": z.string().regex(/^ep_[0-9A-HJKMNP-TV-Z]{26}$/),
  "caseId": z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
  "alternatives": z.array(z.string().min(1)),
  "firstChoice": z.union([
    z.string().min(1),
    z.null()
  ]),
  "finalChoice": z.union([
    z.string().min(1),
    z.null()
  ]),
  "changeReason": z.union([
    z.string().min(1),
    z.null()
  ]),
  "expectedOutcome": z.union([
    z.string().min(1),
    z.null()
  ]),
  "observedOutcome": z.union([
    z.string().min(1),
    z.null()
  ]),
  "reviewDate": z.union([
    z.string().min(1),
    z.null()
  ]).optional(),
  "permissions": z.strictObject({
    "retrieval": z.boolean(),
    "evaluation": z.boolean(),
    "training": z.boolean(),
    "export": z.boolean(),
    "action_evidence": z.boolean(),
}),
  "eligible": z.boolean(),
  "revokedAt": z.union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
    z.null()
  ]),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "workspaceId": z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Episode = z.infer<typeof EpisodeSchema>;
