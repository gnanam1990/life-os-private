import type { CasePayload } from '../../views/case/case-data.js';
import { useLoad } from '../../use-load.js';
import { apiGet, type ApiResult } from '../../api.js';
import { useThreadContext } from '../thread-context.js';

// How a card gets its record: by id, never from the message. Records that live on the thread's
// case come from the case payload the thread loaded once; the rest use their own read route.

export type RecordState<T> =
  | { state: 'loading' }
  | { state: 'error'; message: string; reload: () => void }
  | { state: 'gone'; reason: string }
  | { state: 'ready'; record: T; payload: CasePayload | null; reload: () => void };

/** A record on the thread's case, picked by `pick`. `null` from pick means it is no longer there. */
export function useCaseRecord<T>(pick: (payload: CasePayload) => T | null | undefined): RecordState<T> {
  const { casePayload } = useThreadContext();
  if (casePayload === null) return { state: 'gone', reason: 'This conversation has no case yet.' };
  if (casePayload.state === 'loading') return { state: 'loading' };
  if (casePayload.state === 'error') return { state: 'error', message: casePayload.message, reload: casePayload.reload };
  const record = pick(casePayload.data);
  if (record === null || record === undefined) return { state: 'gone', reason: 'This record is no longer on the case.' };
  return { state: 'ready', record, payload: casePayload.data, reload: casePayload.reload };
}

/** A record with its own read route (an action, the receipt list, workspaces). */
export function useRouteRecord<T>(path: string, pick: (data: unknown) => T | null | undefined): RecordState<T> {
  const { transport, casePayload } = useThreadContext();
  const loaded = useLoad<unknown>(() => apiGet<unknown>(transport, path) as Promise<ApiResult<unknown>>, path);
  if (loaded.state === 'loading') return { state: 'loading' };
  if (loaded.state === 'error') {
    if (loaded.code === 'NOT_FOUND') return { state: 'gone', reason: 'This record is no longer there.' };
    return { state: 'error', message: loaded.message, reload: loaded.reload };
  }
  const record = pick(loaded.data);
  if (record === null || record === undefined) return { state: 'gone', reason: 'This record is no longer there.' };
  return { state: 'ready', record, payload: casePayload?.state === 'ready' ? casePayload.data : null, reload: loaded.reload };
}

/** True when the record moved on since the message posted it. */
export function isStale(revisionAtPost: number | undefined, record: unknown): boolean {
  if (revisionAtPost === undefined || typeof record !== 'object' || record === null) return false;
  const revision = (record as { revision?: unknown }).revision;
  return typeof revision === 'number' && revision > revisionAtPost;
}
