// Thread stream names and timings. Plain constants in their own module, so a screen that only
// needs a timing does not load the thread schemas (and zod) with its first paint.

export const THREAD_SSE_EVENT_NAME = 'thread' as const;
// A host without Transport.subscribe polls GET /v1/threads/{id}/events at this interval while a
// reply runs.
export const THREAD_EVENT_POLL_MS = 1000;
export const THREAD_HEARTBEAT_MS = 15000;
