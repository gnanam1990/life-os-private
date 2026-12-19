import { z } from 'zod';

export const SourceSchema = z.strictObject({
  "id": z.string().regex(/^src_[0-9A-HJKMNP-TV-Z]{26}$/),
  "kind": z.enum(["statement_csv", "statement_pdf", "receipt", "invoice", "eml", "ics", "register"]),
  "digest": z.string().regex(/^[0-9a-f]{64}$/),
  "issuer": z.string().min(1),
  "importedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "classification": z.string().min(1),
  "masked": z.boolean(),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "workspaceId": z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
});

export type Source = z.infer<typeof SourceSchema>;
