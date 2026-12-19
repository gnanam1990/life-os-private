import { z } from 'zod';

export const ProfileSchema = z.strictObject({
  "id": z.string().regex(/^prof_[0-9A-HJKMNP-TV-Z]{26}$/),
  "displayName": z.string().min(1),
  "role": z.enum(["owner", "member", "approver", "operator", "viewer", "auditor"]),
  "isChild": z.boolean(),
});

export type Profile = z.infer<typeof ProfileSchema>;
