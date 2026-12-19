import { z } from 'zod';
import { ThreadIdSchema } from './message.js';

// A conversation (docs/design/CHAT-UI.md section 3.1). Stored in the vault of its workspace.
// One case binds to at most one thread; the workspace is fixed once a case binds.

const isoTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/);

export const THREAD_TITLE_MAX_LENGTH = 120;

export const ThreadSchema = z.strictObject({
  id: ThreadIdSchema,
  vaultId: z.string().regex(/^vault_[0-9A-HJKMNP-TV-Z]{26}$/),
  workspaceId: z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/),
  caseId: z.union([z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/), z.null()]),
  title: z.string().min(1).max(THREAD_TITLE_MAX_LENGTH),
  titleSource: z.enum(['code', 'owner']),
  pinned: z.boolean(),
  archivedAt: z.union([isoTime, z.null()]),
  lastMessageAt: z.union([isoTime, z.null()]),
  unreadAppMessages: z.number().int().min(0),
  revision: z.number().int().min(1),
  createdAt: isoTime,
  updatedAt: isoTime,
});

export type Thread = z.infer<typeof ThreadSchema>;
