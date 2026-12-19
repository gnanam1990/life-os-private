import { z } from 'zod';

export const AuditEntrySchema = z.strictObject({
  "seq": z.number().int().min(1),
  "at": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "actorId": z.string().min(1),
  "kind": z.string().min(1),
  "subjectId": z.string().min(1),
  "prevHash": z.string().regex(/^[0-9a-f]{64}$/),
  "hash": z.string().regex(/^[0-9a-f]{64}$/),
});

export type AuditEntry = z.infer<typeof AuditEntrySchema>;
