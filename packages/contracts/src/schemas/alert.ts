import { z } from 'zod';

export const AlertSchema = z.strictObject({
  "id": z.string().regex(/^alert_[0-9A-HJKMNP-TV-Z]{26}$/),
  "monitorId": z.string().regex(/^mon_[0-9A-HJKMNP-TV-Z]{26}$/),
  "fingerprint": z.string().min(1),
  "raisedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "text": z.string().min(1),
  "state": z.string().min(1),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "workspaceId": z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Alert = z.infer<typeof AlertSchema>;
