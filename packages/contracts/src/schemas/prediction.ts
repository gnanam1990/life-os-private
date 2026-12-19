import { z } from 'zod';

export const PredictionSchema = z.strictObject({
  "id": z.string().regex(/^pred_[0-9A-HJKMNP-TV-Z]{26}$/),
  "episodeId": z.string().regex(/^ep_[0-9A-HJKMNP-TV-Z]{26}$/),
  "commitHash": z.string().regex(/^[0-9a-f]{64}$/),
  "sealedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "revealedAt": z.union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
    z.null()
  ]),
  "status": z.enum(["sealed", "scored", "skipped", "late", "leaked"]),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "workspaceId": z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Prediction = z.infer<typeof PredictionSchema>;
