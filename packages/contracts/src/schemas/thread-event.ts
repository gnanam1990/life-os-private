import { z } from 'zod';
import {
  MessageIdSchema,
  MessagePartSchema,
  MessageSchema,
  MessageStatusSchema,
  ThreadIdSchema,
} from './message.js';

// Thread event stream (docs/design/CHAT-UI.md section 3.2). Same shape as CaseEvent plus the
// thread and message ids. The cursor is opaque and strictly increasing per thread; a client
// resumes from its last cursor and drops any event whose cursor it has already applied.

export const ThreadEventKindSchema = z.enum(['message.created', 'part.added', 'part.updated', 'message.status']);
export type ThreadEventKind = z.infer<typeof ThreadEventKindSchema>;

const PAYLOAD_KEY_BY_KIND: Record<ThreadEventKind, 'message' | 'part' | 'status'> = {
  'message.created': 'message',
  'part.added': 'part',
  'part.updated': 'part',
  'message.status': 'status',
};

export const ThreadEventSchema = z
  .strictObject({
    cursor: z.string().min(1),
    threadId: ThreadIdSchema,
    messageId: MessageIdSchema,
    kind: ThreadEventKindSchema,
    at: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/),
    payload: z.union([
      z.strictObject({ message: MessageSchema }),
      z.strictObject({ part: MessagePartSchema }),
      z.strictObject({ status: MessageStatusSchema }),
    ]),
  })
  .superRefine((e, ctx) => {
    const key = PAYLOAD_KEY_BY_KIND[e.kind];
    if (!(key in e.payload)) {
      ctx.addIssue({ code: 'custom', message: `${e.kind} carries payload.${key}`, path: ['payload'] });
    }
    if ('message' in e.payload && (e.payload.message.id !== e.messageId || e.payload.message.threadId !== e.threadId)) {
      ctx.addIssue({ code: 'custom', message: 'payload.message must match messageId and threadId', path: ['payload'] });
    }
  });
export type ThreadEvent = z.infer<typeof ThreadEventSchema>;

// One frame on the wire. Over Server-Sent Events each frame is sent as
//   id: <cursor of the event, or the current cursor>
//   event: thread
//   data: <one line of JSON, a ThreadStreamFrame>
// followed by a blank line. IPC and in-process hosts deliver the same objects without the text
// framing. `reset` tells the client its cursor is no longer held: reload the thread and continue
// from the given cursor. `heartbeat` keeps idle connections open and carries no data.
export const ThreadStreamFrameSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('event'), event: ThreadEventSchema }),
  z.strictObject({ type: z.literal('heartbeat'), cursor: z.string().min(1) }),
  z.strictObject({ type: z.literal('reset'), reason: z.literal('cursor_expired'), cursor: z.string().min(1) }),
]);
export type ThreadStreamFrame = z.infer<typeof ThreadStreamFrameSchema>;

export const THREAD_SSE_EVENT_NAME = 'thread' as const;
// A host without Transport.subscribe polls GET /v1/threads/{id}/events at this interval while a
// reply runs.
export const THREAD_EVENT_POLL_MS = 1000;
export const THREAD_HEARTBEAT_MS = 15000;
