import { z } from 'zod';
import { MessageIdSchema, ThreadIdSchema } from './message.js';
import { RecordIdSchema } from './thread-intent.js';

// Reverse navigation from a record to the message that produced or mentions it
// (docs/design/CHAT-UI.md section 3.1). Watch alerts and check-ins find their thread through it.

export const ThreadLinkObjectTypeSchema = z.enum(['case', 'watch', 'action', 'decision', 'source', 'draft']);
export type ThreadLinkObjectType = z.infer<typeof ThreadLinkObjectTypeSchema>;

export const ThreadLinkSchema = z.strictObject({
  threadId: ThreadIdSchema,
  messageId: MessageIdSchema,
  objectType: ThreadLinkObjectTypeSchema,
  objectId: RecordIdSchema,
  createdAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
});

export type ThreadLink = z.infer<typeof ThreadLinkSchema>;
