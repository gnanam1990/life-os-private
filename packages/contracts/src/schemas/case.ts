import { z } from 'zod';

export const CaseSchema = z.strictObject({
  "id": z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
  "workspaceId": z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
  "template": z.enum(["repair_or_replace", "buy_or_wait", "renew_or_cancel", "recover_money", "book_or_hold", "resolve_conflict", "review_judgement"]),
  "state": z.enum(["open", "waiting", "watching", "done"]),
  "objective": z.string().min(1),
  "currency": z.string().regex(/^[A-Z]{3}$/),
  "lockedItemIds": z.array(z.string().regex(/^comp_[0-9A-HJKMNP-TV-Z]{26}$/)),
  "missing": z.array(z.string().min(1)),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Case = z.infer<typeof CaseSchema>;
