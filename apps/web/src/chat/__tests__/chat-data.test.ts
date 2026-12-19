import { describe, expect, it } from 'vitest';
import type { ThreadStreamFrame } from '@lifeos/contracts';
import { parseRoute, routeHref } from '../../router.js';
import { EMPTY_THREAD_STATE, isRunning, threadReducer, type PendingSend } from '../data/thread-state.js';
import { sourceIdFrom } from '../data/thread-client.js';
import { groupThreads, bucketFor } from '../sidebar/group-threads.js';
import { renderCopy } from '../parts/code-line.js';
import { message, ownerMessage, partId, thread, THREAD_ID, WS_ID, id } from './fixtures.js';

function event(cursor: string, messageId: string, payload: unknown, kind = 'part.added'): ThreadStreamFrame {
  return { type: 'event', event: { cursor, threadId: THREAD_ID, messageId, kind, at: '2026-12-19T10:00:01Z', payload } } as ThreadStreamFrame;
}

describe('thread state', () => {
  const app = message({ id: id('msg', 'C'), seq: 2, status: 'running', parts: [] });

  it('applies each event once by cursor and follows the cursor', () => {
    const loaded = threadReducer(EMPTY_THREAD_STATE, { type: 'loaded', thread: thread(), messages: [app], hasMore: false });
    const part = { id: partId(), kind: 'line', origin: 'code', key: 'help', refs: {} };
    const frames = [event('c1', app.id, { part }), event('c1', app.id, { part }), { type: 'heartbeat', cursor: 'c1' } as ThreadStreamFrame];
    const next = threadReducer(loaded, { type: 'frames', frames });
    expect(next.messages[0]?.parts).toHaveLength(1);
    expect(next.cursor).toBe('c1');
    const done = threadReducer(next, { type: 'frames', frames: [event('c2', app.id, { status: 'complete' }, 'message.status')] });
    expect(done.messages[0]?.status).toBe('complete');
    expect(isRunning(done.messages)).toBe(false);
  });

  it('binds the case a reply opened, so its cards and board load without a reload', () => {
    const loaded = threadReducer(EMPTY_THREAD_STATE, { type: 'loaded', thread: thread({ caseId: null }), messages: [app], hasMore: false });
    const caseId = id('case', '9');
    const part = { id: partId(), kind: 'line', origin: 'code', key: 'case_opened', refs: { case: caseId } };
    const next = threadReducer(loaded, { type: 'frames', frames: [event('c1', app.id, { part })] });
    expect(next.thread?.caseId).toBe(caseId);
    // A thread already bound to a case keeps it.
    const other = { id: partId(), kind: 'openui', caseId: id('case', '8'), group: 'core', program: 'root = Screen("x", [])' };
    expect(threadReducer(next, { type: 'frames', frames: [event('c2', app.id, { part: other })] }).thread?.caseId).toBe(caseId);
  });

  it('a part.updated replaces the part in place', () => {
    const step = { id: partId(), kind: 'step', label: 'looking_up_prices', state: 'running' };
    const withStep = { ...app, parts: [step] } as typeof app;
    const loaded = threadReducer(EMPTY_THREAD_STATE, { type: 'loaded', thread: thread(), messages: [withStep], hasMore: false });
    const next = threadReducer(loaded, { type: 'frames', frames: [event('c3', app.id, { part: { ...step, state: 'done', ms: 1200 } }, 'part.updated')] });
    expect(next.messages[0]?.parts).toEqual([{ ...step, state: 'done', ms: 1200 }]);
  });

  it('a snapshot older than the applied stream does not roll a reply back to running', () => {
    const running = message({ id: id('msg', 'D'), seq: 2, status: 'running', parts: [] });
    let s = threadReducer(EMPTY_THREAD_STATE, { type: 'loaded', thread: thread(), messages: [running], hasMore: false });
    s = threadReducer(s, { type: 'frames', frames: [event('c5', running.id, { status: 'complete' }, 'message.status')] });
    s = threadReducer(s, { type: 'loaded', thread: thread(), messages: [running], hasMore: false });
    expect(s.messages[0]?.status).toBe('complete');
  });

  it('a reset frame asks for a reload from storage', () => {
    const next = threadReducer(EMPTY_THREAD_STATE, { type: 'frames', frames: [{ type: 'reset', reason: 'cursor_expired', cursor: 'c9' }] });
    expect(next.needsReload).toBe(true);
    expect(next.cursor).toBe('c9');
  });

  it('an optimistic owner message is dropped once the stored one with its request id arrives', () => {
    const pending: PendingSend = { localId: 'l1', requestId: 'req-42', text: 'Hello', attachments: [], state: 'sending', createdAt: '2026-12-19T10:00:00Z' };
    let s = threadReducer(EMPTY_THREAD_STATE, { type: 'send', pending });
    s = threadReducer(s, { type: 'send_failed', requestId: 'req-42' });
    expect(s.pending[0]?.state).toBe('not_delivered');
    s = threadReducer(s, { type: 'resend', requestId: 'req-42' });
    expect(s.pending[0]?.state).toBe('sending');
    s = threadReducer(s, { type: 'loaded', thread: thread(), messages: [ownerMessage('Hello', { requestId: 'req-42' })], hasMore: false });
    expect(s.pending).toEqual([]);
  });
});

describe('thread grouping (ported)', () => {
  const now = '2026-12-19T12:00:00Z';
  it('buckets by day in the given time zone', () => {
    expect(bucketFor('2026-12-19T01:00:00Z', now, 'UTC')).toBe('today');
    expect(bucketFor('2026-12-18T20:00:00Z', now, 'UTC')).toBe('yesterday');
    expect(bucketFor('2026-12-18T20:00:00Z', now, 'Asia/Kolkata')).toBe('today');
    expect(bucketFor('2026-11-01T10:00:00Z', now, 'UTC')).toBe('earlier');
  });

  it('groups by workspace, keeps pinned and archived apart, and filters titles on search', () => {
    const a = thread({ id: id('thr', 'A'), title: 'Dishwasher repair', lastMessageAt: '2026-12-19T09:00:00Z' });
    const b = thread({ id: id('thr', 'B'), title: 'Car insurance renewal', pinned: true });
    const c = thread({ id: id('thr', 'C'), title: 'Old fridge', archivedAt: '2026-12-01T00:00:00Z' });
    const g = groupThreads([a, b, c], new Map([[WS_ID, 'Home assets']]), { nowIso: now, timeZone: 'UTC' });
    expect(g.pinned.map((t) => t.id)).toEqual([b.id]);
    expect(g.archived.map((t) => t.id)).toEqual([c.id]);
    expect(g.groups[0]?.name).toBe('Home assets');
    expect(g.groups[0]?.buckets[0]?.threads.map((t) => t.id)).toEqual([a.id]);
    const found = groupThreads([a, b, c], new Map(), { nowIso: now, timeZone: 'UTC', search: 'renewal' });
    expect(found.results?.map((t) => t.id)).toEqual([b.id]);
  });
});

describe('routes', () => {
  it('parses and writes the conversation routes', () => {
    expect(parseRoute('')).toEqual({ name: 'today' });
    expect(parseRoute('#/new')).toEqual({ name: 'new' });
    expect(parseRoute(`#/t/${THREAD_ID}`)).toEqual({ name: 'thread', id: THREAD_ID, board: null });
    expect(parseRoute(`#/t/${THREAD_ID}/board/plan`)).toEqual({ name: 'thread', id: THREAD_ID, board: 'plan' });
    expect(parseRoute(`#/t/${THREAD_ID}/board/nonsense`)).toEqual({ name: 'thread', id: THREAD_ID, board: 'compare' });
    expect(parseRoute('#/t/not-an-id')).toEqual({ name: 'today' });
    expect(routeHref({ name: 'thread', id: THREAD_ID, board: 'decide' })).toBe(`#/t/${THREAD_ID}/board/decide`);
    expect(routeHref({ name: 'new' })).toBe('#/new');
  });
});

describe('helpers', () => {
  it('finds a source id in an import reply and ignores other ids', () => {
    const src = id('src', '7');
    expect(sourceIdFrom({ sourceId: src })).toBe(src);
    expect(sourceIdFrom({ reading: { source: { id: src } } })).toBe(src);
    expect(sourceIdFrom({ documentId: 'doc_1' })).toBeNull();
  });

  it('fills copy slots in order', () => {
    const out = renderCopy('Case opened: {case}.', (slot) => `[${slot}]`);
    expect(out[0]).toBe('Case opened: ');
    expect(out[2]).toBe('.');
  });
});
