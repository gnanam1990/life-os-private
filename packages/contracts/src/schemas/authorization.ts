import { z } from 'zod';

export const AuthorizationSchema = z.strictObject({
  "id": z.string().regex(/^auth_[0-9A-HJKMNP-TV-Z]{26}$/),
  "actionId": z.string().regex(/^act_[0-9A-HJKMNP-TV-Z]{26}$/),
  "approverId": z.string().regex(/^prof_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "usedAt": z.union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
    z.null()
  ]),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "workspaceId": z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
});

export type Authorization = z.infer<typeof AuthorizationSchema>;
