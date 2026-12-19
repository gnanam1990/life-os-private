import { describe, expect, it } from 'vitest';
import type { Message, Thread } from '@lifeos/contracts';
import { MemoryDbFactory } from '../drivers/memory.js';
import { openVault } from '../vault.js';
import { threadMigrations } from '../../migrations/002-threads.js';
import { ledgerMigrations } from '../../migrations/001-ledger.js';
import { THREAD_EVENTS_KEPT, ThreadStore } from '../repos/threads.js';
import { randomKey } from '../crypto.js';

const VAULT = `vault_${'0'.repeat(25)}A`;
const WS = `ws_${'0'.repeat(25)}1`;
const NOW = '2026-12-19T10:00:00.000Z';
let n = 0;
const id = (prefix: string) => `${prefix}_${String(++n).padStart(26, '0')}`;

async function openStore(name = `t${Math.random()}`, key = randomKey()) {
  const factory = new MemoryDbFactory();
  const opened = await openVault(factory, name, key, [...ledgerMigrations, ...threadMigrations]);
  if (!opened.ok) throw new Error(opened.error);
  return { store: new ThreadStore(opened.value.db, key), db: opened.value.db, factory, key };
}

function thread(over: Partial<Thread> = {}): Thread {
  return {
    id: id('thr'),
    vaultId: VAULT,
    workspaceId: WS,
    caseId: null,
    title: 'New conversation',
    titleSource: 'code',
    pinned: false,
    archivedAt: null,
    lastMessageAt: null,
    unreadAppMessages: 0,
    revision: 1,
    createdAt: NOW,
    updatedAt: NOW,
    ...over,
  };
}

function ownerMessage(threadId: string, text = 'my fridge is noisy'): Omit<Message, 'seq'> {
  return {
    id: id('msg'),
    threadId,
    role: 'owner',
    status: 'complete',
    origin: 'owner',
    replyTo: null,
    requestId: 'r1',
    parts: [{ id: id('part'), kind: 'owner_text', text }],
    createdAt: NOW,
    updatedAt: NOW,
  };
}

describe('ThreadStore threads', () => {
  it('creates a thread once per request id and keeps the payload encrypted', async () => {
    const { store, db } = await openStore();
    const t = thread({ title: 'Secret fridge title' });
    const first = await store.createThread(t, 'req-a');
    const again = await store.createThread(thread(), 'req-a');
    expect(first.ok && again.ok && again.value.id === t.id).toBe(true);
    const raw = await db.query<{ payload: Uint8Array }>('SELECT payload FROM threads');
    expect(raw).toHaveLength(1);
    expect(Buffer.from(raw[0]!.payload).toString('latin1')).not.toContain('Secret fridge');
  });

  it('refuses an invalid thread', async () => {
    const { store } = await openStore();
    expect(await store.createThread({ ...thread(), title: '' }, 'req-bad')).toEqual({ ok: false, error: 'VALIDATION' });
  });

  it('owner edits check and advance the revision; activity does not', async () => {
    const { store } = await openStore();
    const t = thread();
    await store.createThread(t, 'c1');
    const edited = await store.editThread(VAULT, t.id, (c) => ({ ...c, title: 'Fridge', titleSource: 'owner' }), { requestId: 'e1', expectedRevision: 1 });
    expect(edited.ok && edited.value.revision).toBe(2);
    const replay = await store.editThread(VAULT, t.id, (c) => ({ ...c, title: 'Other' }), { requestId: 'e1', expectedRevision: 1 });
    expect(replay.ok && replay.value.title).toBe('Fridge');
    const stale = await store.editThread(VAULT, t.id, (c) => ({ ...c, pinned: true }), { requestId: 'e2', expectedRevision: 1 });
    expect(stale).toEqual({ ok: false, error: 'CONFLICT_STALE_REVISION' });
    const touched = await store.touchThread(VAULT, t.id, (c) => ({ ...c, unreadAppMessages: 3, lastMessageAt: NOW }));
    expect(touched?.revision).toBe(2);
    expect((await store.getThread(VAULT, t.id))?.unreadAppMessages).toBe(3);
    expect(await store.editThread(VAULT, id('thr'), (c) => c, { requestId: 'e3', expectedRevision: 1 })).toEqual({ ok: false, error: 'NOT_FOUND' });
    expect(await store.touchThread(VAULT, id('thr'), (c) => c)).toBeNull();
  });

  it('lists pinned first, filters workspace and archive, pages', async () => {
    const { store } = await openStore();
    const a = thread({ lastMessageAt: '2026-12-19T09:00:00.000Z' });
    const b = thread({ lastMessageAt: '2026-12-19T11:00:00.000Z' });
    const c = thread({ pinned: true });
    const d = thread({ archivedAt: NOW });
    const other = thread({ workspaceId: `ws_${'0'.repeat(25)}2` });
    for (const [i, t] of [a, b, c, d, other].entries()) await store.createThread(t, `l${i}`);
    const listed = await store.listThreads(VAULT, { workspaceId: WS, archived: false, offset: 0, limit: 50 });
    expect(listed.threads.map((t) => t.id)).toEqual([c.id, b.id, a.id]);
    expect((await store.listThreads(VAULT, { archived: true, offset: 0, limit: 50 })).threads.map((t) => t.id)).toEqual([d.id]);
    const page = await store.listThreads(VAULT, { workspaceId: WS, archived: false, offset: 0, limit: 2 });
    expect(page.hasMore).toBe(true);
  });

  it('binds one case to one thread', async () => {
    const { store } = await openStore();
    const caseId = `case_${'0'.repeat(25)}9`;
    const a = thread();
    const b = thread();
    await store.createThread(a, 'b1');
    await store.createThread(b, 'b2');
    expect((await store.touchThread(VAULT, a.id, (c) => ({ ...c, caseId })))?.caseId).toBe(caseId);
    expect((await store.threadForCase(VAULT, caseId))?.id).toBe(a.id);
    await expect(store.touchThread(VAULT, b.id, (c) => ({ ...c, caseId }))).rejects.toThrow();
  });

  it('remembers the preview acceptance per thread', async () => {
    const { store } = await openStore();
    const t = thread();
    await store.createThread(t, 'p1');
    expect(await store.previewAccepted(VAULT, t.id)).toBe(false);
    await store.acceptPreview(VAULT, t.id);
    expect(await store.previewAccepted(VAULT, t.id)).toBe(true);
  });
});

describe('ThreadStore messages', () => {
  it('appends with increasing seq, validates parts and pages backwards', async () => {
    const { store } = await openStore();
    const t = thread();
    await store.createThread(t, 'm0');
    const written = await store.appendMessages([ownerMessage(t.id), ownerMessage(t.id)], { requestId: 'post-1', result: { ok: 1 } });
    expect(written.ok && written.value.map((m) => m.seq)).toEqual([1, 2]);
    expect(await store.replay('post-1')).toEqual({ ok: 1 });
    for (let i = 0; i < 3; i += 1) await store.appendMessages([ownerMessage(t.id)]);
    const last = await store.listMessages(VAULT, t.id, { limit: 2 });
    expect(last.messages.map((m) => m.seq)).toEqual([4, 5]);
    expect(last.hasMore).toBe(true);
    const before = await store.listMessages(VAULT, t.id, { beforeSeq: 4, limit: 10 });
    expect(before.messages.map((m) => m.seq)).toEqual([1, 2, 3]);
    expect(before.hasMore).toBe(false);
    // An app message may never carry the owner's text.
    const bad = { ...ownerMessage(t.id), role: 'app' as const, origin: 'reply' as const, replyTo: last.messages[0]!.id };
    expect(await store.appendMessages([bad])).toEqual({ ok: false, error: 'VALIDATION' });
    expect(await store.appendMessages([])).toEqual({ ok: true, value: [] });
    expect(await store.appendMessages([ownerMessage(id('thr'))])).toEqual({ ok: false, error: 'NOT_FOUND' });
  });

  it('updates a message and refuses invalid parts', async () => {
    const { store } = await openStore();
    const t = thread();
    await store.createThread(t, 'u0');
    const [m] = (await store.appendMessages([ownerMessage(t.id)])).ok ? ((await store.listMessages(VAULT, t.id, { limit: 1 })).messages) : [];
    const done = await store.updateMessage(VAULT, m!.id, (c) => ({ ...c, status: 'stopped' }));
    expect(done.ok && done.value.status).toBe('stopped');
    const refused = await store.updateMessage(VAULT, m!.id, (c) => ({ ...c, parts: [{ id: id('part'), kind: 'line', origin: 'model', text: 'It costs 240', fallbackKey: 'help' }] }));
    expect(refused).toEqual({ ok: false, error: 'VALIDATION' });
    expect(await store.updateMessage(VAULT, id('msg'), (c) => c)).toEqual({ ok: false, error: 'NOT_FOUND' });
  });
});

describe('ThreadStore links, events and retries', () => {
  it('finds threads that mention an object', async () => {
    const { store } = await openStore();
    const link = { threadId: id('thr'), messageId: id('msg'), objectType: 'case' as const, objectId: `case_${'0'.repeat(25)}7`, createdAt: NOW };
    await store.addLink(link, VAULT);
    await store.addLink(link, VAULT);
    expect(await store.findLinks(VAULT, 'case', link.objectId)).toEqual([link]);
    expect(await store.findLinks(VAULT, 'watch', link.objectId)).toEqual([]);
  });

  it('gives strictly increasing cursors, replays after a cursor and resets behind the floor', async () => {
    const { store } = await openStore();
    const t = thread();
    await store.createThread(t, 'ev0');
    const messageId = id('msg');
    const emit = () => store.appendEvent(VAULT, { threadId: t.id, messageId, kind: 'message.status', at: NOW, payload: { status: 'running' } });
    const e1 = await emit();
    const e2 = await emit();
    expect(Number(e2.cursor)).toBeGreaterThan(Number(e1.cursor));
    expect((await store.eventsSince(VAULT, t.id, e1.cursor)).events.map((e) => e.cursor)).toEqual([e2.cursor]);
    expect(await store.eventsSince(VAULT, t.id, null)).toEqual({ events: [], reset: false, latest: e2.cursor });
    expect((await store.eventsSince(VAULT, t.id, 'garbage')).reset).toBe(true);
    expect((await store.eventsSince(VAULT, t.id, '999999')).reset).toBe(true);
    for (let i = 0; i < THREAD_EVENTS_KEPT + 5; i += 1) await emit();
    expect((await store.eventsSince(VAULT, t.id, e1.cursor)).reset).toBe(true);
    const latest = await store.latestCursor(t.id);
    expect((await store.eventsSince(VAULT, t.id, String(Number(latest) - 3))).events).toHaveLength(3);
    expect(await store.latestCursor(id('thr'))).toBe('0');
  }, 30_000);

  it('keeps retry records encrypted and removable', async () => {
    const { store } = await openStore();
    const partId = id('part');
    await store.putRetry(VAULT, partId, { messageId: id('msg'), data: { intent: 'show_today' } });
    expect((await store.getRetry(VAULT, partId))?.data).toEqual({ intent: 'show_today' });
    await store.dropRetry(partId);
    expect(await store.getRetry(VAULT, partId)).toBeNull();
  });

  it('runs concurrent transactions on one connection without collisions', async () => {
    const { store } = await openStore();
    const threads = Array.from({ length: 20 }, () => thread());
    const results = await Promise.all(threads.map((t, i) => store.createThread(t, `cc${i}`)));
    expect(results.every((r) => r.ok)).toBe(true);
  });
});
