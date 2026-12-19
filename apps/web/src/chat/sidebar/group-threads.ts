/**
 * Portions copyright (c) 2025 Bytedance, Inc. and its affiliates.
 * From UI-TARS Desktop (https://github.com/bytedance/UI-TARS-desktop),
 * multimodal/tarko/agent-ui/src/standalone/sidebar/ChatSession.tsx (session date groups), commit 3ac2cb8d.
 * Licensed under the Apache License 2.0; see third_party/ui-tars-desktop/LICENSE.
 * Modified by Life OS contributors, 2026: a pure function; a workspace level above the date
 * buckets; days counted in a given time zone instead of the browser clock; pinned and archived
 * threads split out; title-only search.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Thread } from '@lifeos/contracts';

export type BucketKey = 'today' | 'yesterday' | 'thisWeek' | 'earlier';

export const BUCKET_LABELS: Readonly<Record<BucketKey, string>> = {
  today: 'Today',
  yesterday: 'Yesterday',
  thisWeek: 'This week',
  earlier: 'Earlier',
};

const BUCKET_ORDER: readonly BucketKey[] = ['today', 'yesterday', 'thisWeek', 'earlier'];

export interface ThreadBucket {
  key: BucketKey;
  label: string;
  threads: Thread[];
}

export interface WorkspaceGroup {
  workspaceId: string;
  name: string;
  count: number;
  buckets: ThreadBucket[];
}

export interface GroupedThreads {
  pinned: Thread[];
  groups: WorkspaceGroup[];
  archived: Thread[];
  /** Set when a search is active: the flat list of title matches. */
  results: Thread[] | null;
}

/** "2026-12-19" for an instant, in the given IANA time zone. */
export function dayKey(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function daysBetween(fromKey: string, toKey: string): number {
  return Math.round((Date.parse(`${toKey}T00:00:00Z`) - Date.parse(`${fromKey}T00:00:00Z`)) / 86_400_000);
}

export function bucketFor(iso: string, nowIso: string, timeZone: string): BucketKey {
  const age = daysBetween(dayKey(iso, timeZone), dayKey(nowIso, timeZone));
  if (age <= 0) return 'today';
  if (age === 1) return 'yesterday';
  if (age < 7) return 'thisWeek';
  return 'earlier';
}

function activity(t: Thread): string {
  return t.lastMessageAt ?? t.updatedAt ?? t.createdAt;
}

function newestFirst(a: Thread, b: Thread): number {
  return activity(b).localeCompare(activity(a));
}

export function groupThreads(
  threads: readonly Thread[],
  workspaceNames: ReadonlyMap<string, string>,
  opts: { nowIso: string; timeZone: string; search?: string; currentWorkspaceId?: string | null },
): GroupedThreads {
  const active = threads.filter((t) => t.archivedAt === null);
  const archived = threads.filter((t) => t.archivedAt !== null).sort(newestFirst);
  const search = opts.search?.trim().toLocaleLowerCase() ?? '';
  if (search.length > 0) {
    return { pinned: [], groups: [], archived: [], results: active.filter((t) => t.title.toLocaleLowerCase().includes(search)).sort(newestFirst) };
  }
  const pinned = active.filter((t) => t.pinned).sort(newestFirst);
  const byWorkspace = new Map<string, Thread[]>();
  for (const t of active) {
    if (t.pinned) continue;
    const list = byWorkspace.get(t.workspaceId) ?? [];
    list.push(t);
    byWorkspace.set(t.workspaceId, list);
  }
  const groups: WorkspaceGroup[] = [...byWorkspace.entries()].map(([workspaceId, list]) => {
    const sorted = [...list].sort(newestFirst);
    const buckets = BUCKET_ORDER.map((key) => ({
      key,
      label: BUCKET_LABELS[key],
      threads: sorted.filter((t) => bucketFor(activity(t), opts.nowIso, opts.timeZone) === key),
    })).filter((b) => b.threads.length > 0);
    return { workspaceId, name: workspaceNames.get(workspaceId) ?? 'Workspace', count: sorted.length, buckets };
  });
  // The current workspace first, then the most recently active.
  groups.sort((a, b) => {
    if (a.workspaceId === opts.currentWorkspaceId) return -1;
    if (b.workspaceId === opts.currentWorkspaceId) return 1;
    const la = a.buckets[0]?.threads[0];
    const lb = b.buckets[0]?.threads[0];
    return la === undefined || lb === undefined ? 0 : newestFirst(la, lb);
  });
  return { pinned, groups, archived, results: null };
}

/** Rows shown per date bucket before "Show more". */
export const BUCKET_PAGE = 10;
