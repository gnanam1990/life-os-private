import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { THREAD_EVENT_POLL_MS, THREAD_HEARTBEAT_MS } from '@lifeos/contracts';
import type { Transport } from '../../transport.js';
import { threadClient } from './thread-client.js';
import { asThreadFrame, EMPTY_THREAD_STATE, isRunning, threadReducer, type PendingSend, type ThreadState } from './thread-state.js';

// One open thread: loads it, follows its event stream (Transport.subscribe when the host has
// it, otherwise GET /events?cursor= every THREAD_EVENT_POLL_MS while a reply runs and every
// THREAD_HEARTBEAT_MS when idle), resumes from the last cursor after a drop, reloads on a reset
// frame, and sends with an optimistic owner message reconciled by request id.

export type LoadState = { state: 'loading' } | { state: 'ready' } | { state: 'error'; code: string; message: string };

export interface UseThread {
  load: LoadState;
  data: ThreadState;
  running: boolean;
  send(input: { text: string; attachments: readonly { sourceId: string; mime: string }[]; previewShown?: true }): Promise<boolean>;
  resend(requestId: string): Promise<void>;
  stop(messageId: string): Promise<string | null>;
  retryPart(messageId: string, partId: string): Promise<string | null>;
  choose(messageId: string, index: number): Promise<string | null>;
  loadOlder(): Promise<void>;
  reload(): void;
}

/** The thread's event cursor when the snapshot was read (GET /v1/threads/:id meta.cursor). */
function snapshotCursor(meta: Record<string, unknown>): string | null {
  const cursor = meta['cursor'];
  return typeof cursor === 'string' && cursor.length > 0 ? cursor : null;
}

let localCounter = 0;
function newRequestId(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `req-${Date.now()}-${++localCounter}`;
}

export function useThread(transport: Transport, threadId: string): UseThread {
  const client = useMemo(() => threadClient(transport), [transport]);
  const [data, dispatch] = useReducer(threadReducer, EMPTY_THREAD_STATE);
  const [load, setLoad] = useState<LoadState>({ state: 'loading' });
  const [tick, setTick] = useState(0);
  const cursorRef = useRef<string | null>(null);
  const runningRef = useRef(false);
  const live = useRef(true);
  cursorRef.current = data.cursor;
  const running = isRunning(data.messages);
  runningRef.current = running;

  const reload = useCallback(() => setTick((t) => t + 1), []);

  // Load (and reload after a reset frame).
  useEffect(() => {
    live.current = true;
    let current = true;
    setLoad((l) => (l.state === 'ready' ? l : { state: 'loading' }));
    void client.get(threadId).then((res) => {
      if (!current) return;
      if (!res.ok) {
        setLoad({ state: 'error', code: res.code, message: res.message });
        return;
      }
      dispatch({ type: 'loaded', thread: res.data.thread, messages: res.data.messages, hasMore: res.data.hasMore, cursor: snapshotCursor(res.meta) });
      setLoad({ state: 'ready' });
    });
    return () => {
      current = false;
      live.current = false;
    };
  }, [client, threadId, tick]);

  // A reset frame reloads; a reply that opened a case re-reads the thread row, so the header
  // title, the board and the composer follow the new case without the owner reloading.
  useEffect(() => {
    if (data.needsReload || data.needsThreadRead) reload();
  }, [data.needsReload, data.needsThreadRead, reload]);

  // Follow the stream once the thread is loaded. A polling host restarts (and polls at once)
  // when a reply starts, so the first parts show without waiting for the idle interval.
  const ready = load.state === 'ready';
  const restartKey = transport.subscribe === undefined && running ? 'fast' : 'normal';
  useEffect(() => {
    if (!ready) return;
    let stopped = false;
    let unsubscribe: (() => void) | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const path = `/v1/threads/${threadId}/events`;

    const catchUp = async (): Promise<void> => {
      const res = await client.events(threadId, cursorRef.current);
      if (stopped || !res.ok) return;
      const frames = res.data.frames.flatMap((f) => {
        const frame = asThreadFrame(f);
        return frame === null ? [] : [frame];
      });
      dispatch({ type: 'frames', frames, cursor: res.data.cursor });
    };
    const poll = async (): Promise<void> => {
      if (stopped) return;
      await catchUp();
      if (stopped) return;
      timer = setTimeout(() => void poll(), runningRef.current ? THREAD_EVENT_POLL_MS : THREAD_HEARTBEAT_MS);
    };

    if (transport.subscribe !== undefined) {
      unsubscribe = transport.subscribe(
        path,
        cursorRef.current,
        (e) => {
          const frame = asThreadFrame(e);
          if (frame !== null && !stopped) dispatch({ type: 'frames', frames: [frame] });
        },
        (code) => {
          if (stopped) return;
          // A dropped stream reconnects by itself from its last cursor; one catch-up read covers
          // the gap (frames are applied once by cursor). LOCKED, SCOPE_DENIED and NOT_FOUND end it.
          if (code === 'SOURCE_UNAVAILABLE') void catchUp();
        },
      );
    } else {
      void poll();
    }
    return () => {
      stopped = true;
      unsubscribe?.();
      if (timer !== null) clearTimeout(timer);
    };
  }, [ready, transport, client, threadId, restartKey]);

  const deliver = useCallback(
    async (pending: PendingSend): Promise<boolean> => {
      const thread = data.thread;
      if (thread === null) return false;
      const body: { text?: string; sourceIds?: string[]; previewShown?: true } = {};
      if (pending.text.trim().length > 0) body.text = pending.text;
      if (pending.attachments.length > 0) body.sourceIds = pending.attachments.map((a) => a.sourceId);
      if (pending.previewShown === true && body.text !== undefined) body.previewShown = true;
      const res = await client.send(thread, body, pending.requestId);
      if (!live.current) return res.ok;
      if (!res.ok) {
        dispatch({ type: 'send_failed', requestId: pending.requestId });
        return false;
      }
      dispatch({ type: 'sent', requestId: pending.requestId });
      // Pick up the stored owner message and the reply even before the stream delivers them.
      const fresh = await client.get(thread.id);
      if (live.current && fresh.ok) dispatch({ type: 'loaded', thread: fresh.data.thread, messages: fresh.data.messages, hasMore: fresh.data.hasMore, cursor: snapshotCursor(fresh.meta) });
      return true;
    },
    [client, data.thread],
  );

  const send = useCallback<UseThread['send']>(
    async ({ text, attachments, previewShown }) => {
      const pending: PendingSend = {
        ...(previewShown === true ? { previewShown } : {}),
        localId: `local-${newRequestId()}`,
        requestId: newRequestId(),
        text,
        attachments,
        state: 'sending',
        createdAt: new Date().toISOString(),
      };
      dispatch({ type: 'send', pending });
      return deliver(pending);
    },
    [deliver],
  );

  const resend = useCallback<UseThread['resend']>(
    async (requestId) => {
      const pending = data.pending.find((p) => p.requestId === requestId);
      if (pending === undefined) return;
      dispatch({ type: 'resend', requestId });
      await deliver(pending); // same request id: the core replays instead of storing it twice
    },
    [data.pending, deliver],
  );

  const stop = useCallback<UseThread['stop']>(
    async (messageId) => {
      const res = await client.stop(threadId, messageId);
      if (!res.ok) return res.message;
      dispatch({ type: 'message', message: res.data });
      return null;
    },
    [client, threadId],
  );

  const retryPart = useCallback<UseThread['retryPart']>(
    async (messageId, partId) => {
      const res = await client.retry(threadId, messageId, partId, newRequestId());
      if (!res.ok) return res.message;
      reload();
      return null;
    },
    [client, threadId, reload],
  );

  const choose = useCallback<UseThread['choose']>(
    async (messageId, index) => {
      const res = await client.choose(threadId, messageId, index, newRequestId());
      if (!res.ok) return res.message;
      reload();
      return null;
    },
    [client, threadId, reload],
  );

  const loadOlder = useCallback(async () => {
    const first = data.messages[0];
    if (first === undefined || !data.hasMore) return;
    const res = await client.messagesBefore(threadId, first.id);
    if (res.ok) dispatch({ type: 'older', messages: res.data.messages, hasMore: res.data.hasMore });
  }, [client, threadId, data.messages, data.hasMore]);

  return { load, data, running, send, resend, stop, retryPart, choose, loadOlder, reload };
}
