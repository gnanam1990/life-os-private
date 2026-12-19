import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Thread, Workspace } from '@lifeos/contracts';
import { THREAD_HEARTBEAT_MS } from '@lifeos/contracts';
import { apiGet, apiPost } from '../../api.js';
import type { Transport } from '../../transport.js';
import { threadClient, type ThreadPatch } from './thread-client.js';

// The conversation list for the sidebar: active and archived threads, workspace names and
// unread counts. Refreshed on demand (after a send, rename, pin) and on the heartbeat interval
// so unread dots from the scheduler appear without a reload.

const CHECK_IN_INTERVAL_MS = 15 * 60_000;

export type ThreadsLoad = { state: 'loading' } | { state: 'ready' } | { state: 'error'; code: string; message: string };

export interface UseThreads {
  load: ThreadsLoad;
  threads: readonly Thread[];
  workspaces: readonly Workspace[];
  unread: Readonly<Record<string, number>>;
  reload(): void;
  update(thread: Thread, patch: ThreadPatch): Promise<string | null>;
  create(workspaceId: string): Promise<{ ok: true; thread: Thread } | { ok: false; message: string }>;
}

export function useThreads(transport: Transport): UseThreads {
  const client = useMemo(() => threadClient(transport), [transport]);
  const [load, setLoad] = useState<ThreadsLoad>({ state: 'loading' });
  const [threads, setThreads] = useState<readonly Thread[]>([]);
  const [workspaces, setWorkspaces] = useState<readonly Workspace[]>([]);
  const [unread, setUnread] = useState<Readonly<Record<string, number>>>({});
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let live = true;
    void Promise.all([
      client.list({}),
      client.list({ archived: true }),
      apiGet<Workspace[]>(transport, '/v1/workspaces', Array.isArray),
      client.unread(),
    ]).then(([active, archived, ws, counts]) => {
      if (!live) return;
      if (ws.ok) setWorkspaces(ws.data);
      if (counts.ok) setUnread(counts.data.counts);
      if (!active.ok) {
        setLoad({ state: 'error', code: active.code, message: active.message });
        return;
      }
      const byId = new Map<string, Thread>();
      for (const t of [...active.data.threads, ...(archived.ok ? archived.data.threads : [])]) byId.set(t.id, t);
      setThreads([...byId.values()]);
      setLoad({ state: 'ready' });
    });
    return () => {
      live = false;
    };
  }, [client, transport, tick]);

  useEffect(() => {
    const timer = setInterval(reload, THREAD_HEARTBEAT_MS * 2);
    return () => clearInterval(timer);
  }, [reload]);

  // Due check-ins post into their case threads while the app is open: once at start, then on
  // an interval. The core posts each one once, so a repeat run posts nothing.
  useEffect(() => {
    let live = true;
    const run = (): void => {
      void apiPost<{ posted?: unknown }>(transport, '/v1/check-ins/run', undefined).then((res) => {
        if (live && res.ok && typeof res.data.posted === 'number' && res.data.posted > 0) reload();
      });
    };
    run();
    const timer = setInterval(run, CHECK_IN_INTERVAL_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [transport, reload]);

  const update = useCallback<UseThreads['update']>(
    async (thread, patch) => {
      const res = await client.patch(thread, patch);
      if (!res.ok) return res.message;
      setThreads((list) => list.map((t) => (t.id === res.data.id ? res.data : t)));
      return null;
    },
    [client],
  );

  const create = useCallback<UseThreads['create']>(
    async (workspaceId) => {
      const res = await client.create(workspaceId, typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `thread-${Date.now()}`);
      if (!res.ok) return { ok: false, message: res.message };
      setThreads((list) => [res.data, ...list.filter((t) => t.id !== res.data.id)]);
      return { ok: true, thread: res.data };
    },
    [client],
  );

  return { load, threads, workspaces, unread, reload, update, create };
}
