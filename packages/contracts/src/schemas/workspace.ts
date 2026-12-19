import { z } from 'zod';

export const WorkspaceSchema = z.strictObject({
  "id": z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
  "template": z.enum(["personal", "shopping", "subscriptions", "finance", "family", "home", "office", "startup", "industry", "trading", "travel", "property", "vehicles", "health", "education", "events", "developer", "custom"]),
  "name": z.string().min(1),
  "modelRoute": z.enum(["states_only", "text_with_preview", "local", "none"]),
  "fields": z.array(z.string().min(1)).optional(),
  "retentionDays": z.union([
    z.number().int().min(0),
    z.null()
  ]),
  "vaultId": z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  "revision": z.number().int().min(1),
  "createdAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
  "updatedAt": z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type Workspace = z.infer<typeof WorkspaceSchema>;
