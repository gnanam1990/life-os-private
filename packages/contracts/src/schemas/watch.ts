import { z } from 'zod';
import { MoneySchema } from './money.js';

export const WatchSchema = z.strictObject({
  "id": z.string().regex(/^watch_[0-9A-HJKMNP-TV-Z]{26}$/),
  "caseId": z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/),
  "subject": z.strictObject({
    "modelNumber": z.string().min(1),
    "market": z.string().regex(/^[A-Z]{2}$/),
    "condition": z.enum(["new", "used", "refurbished"]),
}),
  "target": MoneySchema,
  "everyHours": z.number().int().min(1),
  "limits": z.strictObject({
    "callsPerDay": z.number().int().min(1),
    "totalSpendUsd": z.number().min(0),
    "endDate": z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}),
  "state": z.enum(["active", "paused", "stopped", "capped"]),
  "nextAttemptAt": z.union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
    z.null()
  ]),
  "lastCheckedAt": z.union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
    z.null()
  ]),
  "alertFingerprint": z.union([
    z.string().min(1),
    z.null()
  ]),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Watch = z.infer<typeof WatchSchema>;
