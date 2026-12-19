import { z } from 'zod';

export const BackupHeaderSchema = z.strictObject({
  "magic": z.literal("LIFEOSBK"),
  "version": z.literal(1),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "kdf": z.strictObject({
    "algorithm": z.string().min(1),
    "salt": z.string().regex(new RegExp("^[A-Za-z0-9+/]+={0,2}$")),
    "params": z.record(z.string(), z.number().int()),
}),
  "nonce": z.string().regex(new RegExp("^[A-Za-z0-9+/]+={0,2}$")),
});

export type BackupHeader = z.infer<typeof BackupHeaderSchema>;
