import { describe, expect, it } from 'vitest';
import type { Message, MessageReader, OcrClient, OutboundCall, Thread, ThreadStreamFrame } from '@lifeos/contracts';
import { harness, kinds, lineKeys, rid, VAULT } from './thread-helpers.js';

const code = (res: { success: boolean; error: unknown }): string | null =>
  res.success ? null : (res.error as { code: string }).code;

describe('thread routes', () => {
  it('creates, lists, reads and patches a thread with the revision check', async () => {
    const h = await harness();
    const id = await h.newThread();
    const listed = await h.call('GET', '/v1/threads');
    expect((listed.data as { threads: Thread[] }).threads.map((t) => t.id)).toEqual([id]);
    const read = await h.call('GET', `/v1/threads/${id}`);
    expect(read.success).toBe(true);
    expect(read.meta).toMatchObject({ revision: 1, cursor: '0' });

    expect(code(await h.call('PATCH', `/v1/threads/${id}`, { title: 'Fridge' }))).toBe('VALIDATION_FAILED');
    const renamed = await h.call('PATCH', `/v1/threads/${id}`, { title: 'Fridge', pinned: true, vaultId: VAULT }, { expectedRevision: 1 });
    expect(renamed.data).toMatchObject({ title: 'Fridge', titleSource: 'owner', pinned: true, revision: 2 });
    expect(code(await h.call('PATCH', `/v1/threads/${id}`, { pinned: false }, { expectedRevision: 1 }))).toBe('CONFLICT_STALE_REVISION');
    expect(code(await h.call('PATCH', `/v1/threads/${id}`, { color: 'red' }, { expectedRevision: 2 }))).toBe('VALIDATION_FAILED');

    const archived = await h.call('PATCH', `/v1/threads/${id}`, { archived: true }, { expectedRevision: 2 });
    expect((archived.data as Thread).archivedAt).not.toBeNull();
    expect((await h.call('GET', '/v1/threads')).data).toMatchObject({ threads: [], cursor: null });
    const old = await h.call('GET', '/v1/threads', undefined, { query: { archived: 'true' } });
    expect((old.data as { threads: Thread[] }).threads).toHaveLength(1);
    await h.core.dispose();
  });

  it('refuses unknown threads, bad bodies, viewers, other workspaces and a panic lock', async () => {
    const h = await harness();
    const id = await h.newThread();
    expect(code(await h.call('GET', `/v1/threads/thr_${'9'.repeat(26)}`))).toBe('NOT_FOUND');
    expect(code(await h.call('GET', '/v1/threads/nope'))).toBe('NOT_FOUND');
    expect(code(await h.call('POST', '/v1/threads', {}))).toBe('VALIDATION_FAILED');
    expect(code(await h.call('POST', '/v1/threads', { workspaceId: `ws_${'9'.repeat(26)}` }))).toBe('NOT_FOUND');
    expect(code(await h.call('POST', `/v1/threads/${id}/messages`, {}))).toBe('VALIDATION_FAILED');
    expect(code(await h.call('POST', `/v1/threads/${id}/messages`, { text: 'hi', extra: 1 }))).toBe('VALIDATION_FAILED');
    expect(code(await h.call('POST', `/v1/threads/${id}/messages`, { text: 'hi' }, { actorId: 'family_viewer' }))).toBe('SCOPE_DENIED');
    expect(code(await h.call('GET', `/v1/threads/${id}`, undefined, { workspaceId: `ws_${'8'.repeat(26)}` }))).toBe('SCOPE_DENIED');
    expect(code(await h.call('POST', `/v1/threads/${id}/messages`, { sourceIds: [`src_${'7'.repeat(26)}`] }))).toBe('NOT_FOUND');
    expect(code(await h.call('GET', `/v1/threads/${id}/unknown`))).toBe('NOT_FOUND');
    await h.call('POST', '/v1/lock', {});
    expect(code(await h.call('POST', `/v1/threads/${id}/messages`, { text: 'hi' }))).toBe('LOCKED');
    expect(code(await h.call('PATCH', `/v1/threads/${id}`, { pinned: true }, { expectedRevision: 1 }))).toBe('LOCKED');
    expect((await h.call('GET', `/v1/threads/${id}`)).success).toBe(true);
    await h.core.dispose();
  });

  it('replays a message post with the same request id', async () => {
    const h = await harness();
    const id = await h.newThread();
    const requestId = rid();
    const first = await h.call('POST', `/v1/threads/${id}/messages`, { text: 'help' }, { requestId });
    await h.core.idle();
    const again = await h.call('POST', `/v1/threads/${id}/messages`, { text: 'help' }, { requestId });
    expect(again.data).toEqual(first.data);
    expect(again.meta).toMatchObject({ replayed: true });
    expect(await h.messages(id)).toHaveLength(2);
    expect(code(await h.call('POST', `/v1/threads/${id}/messages`, { text: 'help' }, { expectedRevision: 9 }))).toBe('CONFLICT_STALE_REVISION');
    await h.core.dispose();
  });

  it('pages messages backwards', async () => {
    const h = await harness();
    const id = await h.newThread();
    for (let i = 0; i < 3; i += 1) await h.say(id, 'help');
    const all = await h.messages(id);
    expect(all.map((m) => m.seq)).toEqual([1, 2, 3, 4, 5, 6]);
    const before = await h.call('GET', `/v1/threads/${id}/messages`, undefined, { query: { before: all[4]!.id, limit: '2' } });
    expect((before.data as { messages: Message[]; hasMore: boolean }).messages.map((m) => m.seq)).toEqual([3, 4]);
    expect(code(await h.call('GET', `/v1/threads/${id}/messages`, undefined, { query: { before: 'x' } }))).toBe('VALIDATION_FAILED');
    await h.core.dispose();
  });
});

describe('the reply pipeline', () => {
  it('titles the thread with the first sentence, not the whole message with its amounts (QA 0.1.0)', async () => {
    const h = await harness();
    const id = await h.newThread();
    await h.say(id, 'Our washing machine stopped draining. The repair shop quoted 6500 to replace the drain pump. My budget this month is 40000.');
    const thread = (await h.call('GET', `/v1/threads/${id}`)).data as { thread: Thread };
    expect(thread.thread.title).toBe('Our washing machine stopped draining');
  });

  it('opens a case from plain words, binds the thread and shows the case board', async () => {
    const h = await harness();
    const id = await h.newThread();
    const reply = await h.say(id, 'My fridge is noisy and stopped working');
    expect(reply.status).toBe('complete');
    expect(lineKeys(reply)).toEqual(['case_opened']);
    expect(kinds(reply)).toEqual(['line', 'card:case_summary', 'step:preparing_view:done', 'openui']);
    const openui = reply.parts.find((p) => p.kind === 'openui');
    expect(openui).toMatchObject({ fallback: 'generator_unavailable' });
    const thread = (await h.call('GET', `/v1/threads/${id}`)).data as { thread: Thread };
    expect(thread.thread.caseId).toMatch(/^case_/);
    expect(thread.thread.title).toBe('My fridge is noisy and stopped working');
    expect(thread.thread.revision).toBe(1);
    const links = await h.call('GET', '/v1/thread-links', undefined, { query: { objectType: 'case', objectId: thread.thread.caseId! } });
    expect((links.data as unknown[]).length).toBe(1);
    expect(code(await h.call('GET', '/v1/thread-links'))).toBe('VALIDATION_FAILED');

    // With the case open, case intents run in the same thread.
    expect(kinds(await h.say(id, 'I will go with the repair, decide'))).toEqual(['line', 'card:decide']);
    const decide = (await h.messages(id)).at(-1)!.parts.find((p) => p.kind === 'card');
    expect(decide).toMatchObject({ template: 'sealed', ref: { kind: 'case' } });
    expect(kinds(await h.say(id, 'compare the offers'))).toEqual(['line', 'step:preparing_view:done', 'openui']);
    expect(kinds(await h.say(id, 'check prices for this'))).toEqual(['line', 'card:lookup_consent']);
    expect(kinds(await h.say(id, 'find repair shops nearby'))).toEqual(['line', 'card:repair_shops_consent']);
    expect(kinds(await h.say(id, 'watch this and alert me'))).toEqual(['line', 'card:watch_consent']);
    expect(kinds(await h.say(id, 'they quoted 4500 for it'))).toEqual(['line', 'card:quote_form']);
    expect(kinds(await h.say(id, 'record the outcome'))).toEqual(['line', 'choices']);
    expect(lineKeys(await h.say(id, 'show my receipts'))).toEqual(['no_outside_calls']);
    expect(kinds(await h.say(id, 'draft a message to the shop'))).toEqual(['line', 'card:draft_form']);
    expect(kinds(await h.say(id, 'open a new case for the washer'))).toEqual(['line', 'card:case_summary']);
    expect(lineKeys((await h.messages(id)).at(-1)!)).toEqual(['case_already_here']);
    await h.core.dispose();
  });

  it('never stores a figure the owner typed in an app part', async () => {
    const h = await harness();
    const id = await h.newThread();
    await h.say(id, 'The washer is broken, repair costs 18,250 rupees on 2026-12-01');
    await h.say(id, 'they quoted 18250 for the motor');
    for (const m of await h.messages(id)) {
      if (m.role === 'app') expect(JSON.stringify(m.parts)).not.toMatch(/18,?250|2026-12-01/);
    }
    await h.core.dispose();
  });

  it('needs a case for case intents and offers choices when unclear', async () => {
    const h = await harness();
    const id = await h.newThread();
    const needs = await h.say(id, 'compare the offers');
    expect(lineKeys(needs)).toEqual(['needs_case']);
    const unclear = await h.say(id, 'hmm');
    expect(lineKeys(unclear)).toEqual(['choose_one']);
    const choices = unclear.parts.find((p) => p.kind === 'choices');
    expect(choices?.kind === 'choices' && choices.options.at(-1)?.intent).toBe('open_library');

    // Picking "Something else" points at the library; picking show_today runs it.
    const other = await h.call('POST', `/v1/threads/${id}/choices`, { messageId: unclear.id, index: choices!.kind === 'choices' ? choices!.options.length - 1 : 0 });
    expect(other.success).toBe(true);
    await h.core.idle();
    expect(lineKeys((await h.messages(id)).at(-1)!)).toEqual(['library_hint']);
    const ownerEcho = (await h.messages(id)).at(-2)!;
    expect(ownerEcho.parts[0]).toMatchObject({ kind: 'owner_text', text: 'Something else' });

    const todayIndex = choices!.kind === 'choices' ? choices!.options.findIndex((o) => o.intent === 'show_today') : -1;
    await h.call('POST', `/v1/threads/${id}/choices`, { messageId: unclear.id, index: todayIndex });
    await h.core.idle();
    expect(lineKeys((await h.messages(id)).at(-1)!)).toEqual(['no_open_decisions']);
    expect(code(await h.call('POST', `/v1/threads/${id}/choices`, { messageId: unclear.id, index: 4 }))).toBe('NOT_FOUND');
    expect(code(await h.call('POST', `/v1/threads/${id}/choices`, { messageId: unclear.id }))).toBe('VALIDATION_FAILED');
    await h.core.dispose();
  });

  it('a case opened from the choice chip keeps the owner words it was opened from', async () => {
    const h = await harness();
    const id = await h.newThread();
    const words = 'Washing machine makes a grinding sound. Quote 4500, new one 32000.';
    const unclear = await h.say(id, words);
    expect(lineKeys(unclear)).toEqual(['choose_one']);
    const choices = unclear.parts.find((p) => p.kind === 'choices');
    const index = choices?.kind === 'choices' ? choices.options.findIndex((o) => o.intent === 'open_case') : -1;
    expect(index).toBeGreaterThanOrEqual(0);
    await h.call('POST', `/v1/threads/${id}/choices`, { messageId: unclear.id, index });
    await h.core.idle();
    const all = await h.messages(id);
    const reply = all.at(-1)!;
    const chip = all.at(-2)!;
    expect(kinds(reply)).toEqual(expect.arrayContaining(['card:quote_form', 'card:offer_form']));
    // The chip's owner message shows the chip label and points at the message whose words the
    // case was opened from, so the form cards fill in from those words and not from the label.
    expect(chip.parts[0]).toMatchObject({ kind: 'owner_text', text: 'Open a case from this' });
    expect(chip.replyTo).toBe(unclear.replyTo);
    const original = all.find((m) => m.id === chip.replyTo);
    expect(original?.parts[0]).toMatchObject({ kind: 'owner_text', text: words });
    await h.core.dispose();
  });

  it('typed approval words approve nothing', async () => {
    const h = await harness();
    const id = await h.newThread();
    const reply = await h.say(id, 'yes go ahead');
    expect(lineKeys(reply)).toEqual(['typed_text_approves_nothing', 'no_approvals']);
    expect(reply.parts.some((p) => p.kind === 'card')).toBe(false);
    await h.core.dispose();
  });

  it('shows today, help and the document answer path', async () => {
    const h = await harness();
    const id = await h.newThread();
    await h.say(id, 'my geyser is leaking');
    const today = await h.say(id, "what's open today");
    expect(kinds(today)).toEqual(['line', 'card:today_decision']);
    const help = await h.say(id, 'help');
    expect(kinds(help)).toEqual(['line', 'choices']);
    const doc = await h.say(id, 'when does the warranty on my invoice end?');
    expect(lineKeys(doc)).toEqual(['document_no_answer']);
    await h.core.dispose();
  });

  it('fails with a retryable error when no currency is set, and the retry replaces the part', async () => {
    const h = await harness({ currency: false });
    const id = await h.newThread();
    const reply = await h.say(id, 'my fridge is broken');
    expect(lineKeys(reply)).toEqual(['case_currency_missing']);
    // The thread offers the market and currency form inline, so the owner need not leave it.
    expect(kinds(reply)).toEqual(['line', 'card:preferences_form', 'error']);
    const error = reply.parts.find((p) => p.kind === 'error');
    expect(error).toMatchObject({ code: 'NOT_SET_UP', retryable: true });
    expect(code(await h.call('POST', `/v1/threads/${id}/messages/${reply.id}/parts/${reply.parts[0]!.id}/retry`, {}))).toBe('VALIDATION_FAILED');

    await h.call('PATCH', '/v1/settings', { APP_CURRENCY: 'INR' });
    const requestId = rid();
    const retried = await h.call('POST', `/v1/threads/${id}/messages/${reply.id}/parts/${error!.id}/retry`, {}, { requestId });
    expect(retried.success).toBe(true);
    expect((retried.data as { part: { id: string; kind: string } }).part).toMatchObject({ id: error!.id, kind: 'line' });
    const again = await h.call('POST', `/v1/threads/${id}/messages/${reply.id}/parts/${error!.id}/retry`, {}, { requestId });
    expect(again.meta).toMatchObject({ replayed: true });
    const after = (await h.messages(id)).find((m) => m.id === reply.id)!;
    expect(lineKeys(after)).toEqual(['case_currency_missing', 'case_opened']);
    expect(after.parts.some((p) => p.kind === 'error')).toBe(false);
    await h.core.dispose();
  });
});

describe('the Read a message call', () => {
  function reader(output: unknown, status: 'ok' | 'failed' | 'not_set_up' = 'ok'): MessageReader & { seen: string[] } {
    const seen: string[] = [];
    return {
      seen,
      async read(input) {
        seen.push(input.maskedText);
        if (status === 'not_set_up') return { status };
        if (status === 'failed') return { status, endpoint: 'http://127.0.0.1:11434', latencyMs: 4 };
        return { status: 'ok', output, endpoint: 'http://127.0.0.1:11434', latencyMs: 4 };
      },
    };
  }

  it('reads unclear text on a local route, masks it first and keeps a clean model line', async () => {
    const r = reader({ intent: 'show_today', slotRefs: {}, replyText: 'Here is what is still open.' });
    const h = await harness({ modelRoute: 'local', reader: r });
    const id = await h.newThread();
    const reply = await h.say(id, 'that thing from 12 March for 4500, sort it');
    expect(r.seen[0]).not.toMatch(/4500|12 March/);
    expect(kinds(reply)).toEqual(['step:reading_message:done', 'line']);
    expect(lineKeys(reply)).toEqual(['model:Here is what is still open.']);
    const step = reply.parts[0];
    expect(step?.kind === 'step' && step.callId).toMatch(/^call_/);
    const receipts = (await h.call('GET', '/v1/receipts')).data as OutboundCall[];
    expect(receipts).toHaveLength(1);
    expect(receipts[0]).toMatchObject({ destination: 'model', purpose: 'read_message', fieldsSent: ['masked_text'] });
    await h.core.dispose();
  });

  it('drops a model line that names a person and an output with unknown tokens', async () => {
    const named = reader({ intent: 'show_today', slotRefs: {}, replyText: 'Ask Priya about it.' });
    const h = await harness({ modelRoute: 'local', reader: named });
    const id = await h.newThread();
    expect(lineKeys(await h.say(id, 'sort out the thing Priya said'))).toEqual(['no_open_decisions']);
    await h.core.dispose();

    const bogus = reader({ intent: 'show_today', slotRefs: { amount: '[slot_9]' } });
    const h2 = await harness({ modelRoute: 'local', reader: bogus });
    const id2 = await h2.newThread();
    const reply = await h2.say(id2, 'sort out the thing');
    expect(kinds(reply)[0]).toBe('step:reading_message:failed');
    expect(lineKeys(reply)).toEqual(['choose_one']);
    await h2.core.dispose();
  });

  it('does not call the model on states_only, or on text_with_preview before the preview', async () => {
    const r = reader({ intent: 'help', slotRefs: {} });
    const h = await harness({ modelRoute: 'states_only', reader: r });
    const id = await h.newThread();
    expect(lineKeys(await h.say(id, 'sort out the thing'))).toEqual(['choose_one']);
    expect(r.seen).toHaveLength(0);
    await h.core.dispose();

    const r2 = reader({ intent: 'help', slotRefs: {} });
    const h2 = await harness({ modelRoute: 'text_with_preview', reader: r2 });
    const id2 = await h2.newThread();
    await h2.say(id2, 'sort out the thing');
    expect(r2.seen).toHaveLength(0);
    await h2.call('POST', `/v1/threads/${id2}/messages`, { text: 'sort out the thing', previewShown: true });
    await h2.core.idle();
    expect(r2.seen).toHaveLength(1);
    // The thread remembers the preview.
    await h2.say(id2, 'sort out the other thing');
    expect(r2.seen).toHaveLength(2);
    await h2.core.dispose();
  });

  it('shows choices when the endpoint fails or is not set up', async () => {
    for (const status of ['failed', 'not_set_up'] as const) {
      const h = await harness({ modelRoute: 'local', reader: reader(null, status) });
      const id = await h.newThread();
      const reply = await h.say(id, 'sort out the thing');
      expect(kinds(reply)[0]).toBe(`step:reading_message:${status === 'failed' ? 'failed' : 'not_set_up'}`);
      expect(lineKeys(reply)).toEqual(['choose_one']);
      await h.core.dispose();
    }
  });
});

describe('scheduler messages', () => {
  it('a watch crossing its target posts an unread app message into the case thread', async () => {
    const h = await harness({
      extra: {
        lookupBroker: {
          run: async () => ({
            status: 'ok' as const,
            items: [{ price: { amountMinor: 59000, currency: 'INR' } }],
            observedAt: '2026-12-19T00:00:00.000Z',
            fromCache: false,
            endpointUsed: 'shop-search',
          }),
        },
      },
    });
    const id = await h.newThread();
    await h.say(id, 'thinking about buying a new fridge');
    const caseId = ((await h.call('GET', `/v1/threads/${id}`)).data as { thread: Thread }).thread.caseId!;
    const watch = await h.call('POST', '/v1/watches', {
      caseId,
      subject: { modelNumber: 'X200', market: 'IN', condition: 'new' },
      target: { amountMinor: 60000, currency: 'INR' },
      everyHours: 6,
      limits: { callsPerDay: 4, totalSpendUsd: 1, endDate: '2027-01-31' },
    });
    const watchId = (watch.data as { id: string }).id;
    const checked = await h.call('POST', `/v1/watches/${watchId}/check`, {});
    expect(checked.success).toBe(true);
    // The same crossing again posts nothing new.
    await h.call('POST', `/v1/watches/${watchId}/check`, {});

    const unread = await h.call('GET', '/v1/threads/unread');
    expect(unread.data).toEqual({ counts: { [id]: 1 } });
    const alert = (await h.messages(id)).at(-1)!;
    expect(alert).toMatchObject({ role: 'app', origin: 'scheduler', replyTo: null });
    expect(kinds(alert)).toEqual(['line', 'card:watch_alert']);
    expect(JSON.stringify(alert.parts)).not.toContain('59000');
    await h.call('GET', `/v1/threads/${id}`);
    expect((await h.call('GET', '/v1/threads/unread')).data).toEqual({ counts: {} });
    const links = await h.call('GET', '/v1/thread-links', undefined, { query: { objectType: 'watch', objectId: watchId } });
    expect((links.data as unknown[]).length).toBe(1);
    await h.core.dispose();
  });
});

describe('stop, events and the stream', () => {
  it('stops a running reply; nothing is added after the stop', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const slow: MessageReader = {
      async read() {
        await gate;
        return { status: 'ok', output: { intent: 'show_today', slotRefs: {} }, endpoint: 'http://127.0.0.1:11434', latencyMs: 1 };
      },
    };
    const h = await harness({ modelRoute: 'local', reader: slow });
    const id = await h.newThread();
    const posted = await h.call('POST', `/v1/threads/${id}/messages`, { text: 'sort out the thing' });
    const { replyId } = posted.data as { replyId: string };
    await new Promise((r) => setTimeout(r, 30));
    const stopped = await h.call('POST', `/v1/threads/${id}/messages/${replyId}/stop`, {});
    expect((stopped.data as Message).status).toBe('stopped');
    release();
    await h.core.idle();
    const reply = (await h.messages(id)).find((m) => m.id === replyId)!;
    expect(reply.status).toBe('stopped');
    expect(reply.parts.every((p) => p.kind === 'step')).toBe(true);
    // A finished reply is returned as it is.
    const again = await h.call('POST', `/v1/threads/${id}/messages/${replyId}/stop`, {});
    expect((again.data as Message).status).toBe('stopped');
    const owner = (await h.messages(id))[0]!;
    expect(code(await h.call('POST', `/v1/threads/${id}/messages/${owner.id}/stop`, {}))).toBe('VALIDATION_FAILED');
    await h.core.dispose();
  });

  it('polls events after a cursor and resets an expired one', async () => {
    const h = await harness();
    const id = await h.newThread();
    await h.say(id, 'help');
    const all = await h.call('GET', `/v1/threads/${id}/events`, undefined, { query: { cursor: '0' } });
    const frames = (all.data as { frames: ThreadStreamFrame[]; cursor: string }).frames;
    expect(frames[0]).toMatchObject({ type: 'event', event: { kind: 'message.created' } });
    expect(frames.at(-1)).toMatchObject({ type: 'event', event: { kind: 'message.status', payload: { status: 'complete' } } });
    const cursors = frames.map((f) => (f.type === 'event' ? Number(f.event.cursor) : 0));
    expect([...cursors].sort((a, b) => a - b)).toEqual(cursors);
    const tail = await h.call('GET', `/v1/threads/${id}/events`, undefined, { query: { cursor: String(cursors.at(-2)) } });
    expect((tail.data as { frames: unknown[] }).frames).toHaveLength(1);
    const reset = await h.call('GET', `/v1/threads/${id}/events`, undefined, { query: { cursor: '999999' } });
    expect((reset.data as { frames: ThreadStreamFrame[] }).frames[0]).toMatchObject({ type: 'reset', reason: 'cursor_expired' });
    await h.core.dispose();
  });

  it('streams the backlog then live frames, each once', async () => {
    const h = await harness();
    const id = await h.newThread();
    await h.say(id, 'help');
    const got: ThreadStreamFrame[] = [];
    const opened = await h.core.subscribe({ vaultId: VAULT, actorId: 'owner' }, id, '0', (f) => got.push(f));
    expect(opened.ok).toBe(true);
    const backlog = got.length;
    expect(backlog).toBeGreaterThan(3);
    await h.say(id, 'help');
    const cursors = got.flatMap((f) => (f.type === 'event' ? [f.event.cursor] : []));
    expect(new Set(cursors).size).toBe(cursors.length);
    expect(got.length).toBeGreaterThan(backlog);
    if (opened.ok) opened.handle.close();
    const count = got.length;
    await h.say(id, 'help');
    expect(got.length).toBe(count);

    const fresh: ThreadStreamFrame[] = [];
    const now = await h.core.subscribe({ vaultId: VAULT, actorId: 'owner' }, id, null, (f) => fresh.push(f));
    expect(fresh).toHaveLength(0);
    if (now.ok) now.handle.close();
    const expired: ThreadStreamFrame[] = [];
    const late = await h.core.subscribe({ vaultId: VAULT, actorId: 'owner' }, id, '999999', (f) => expired.push(f));
    expect(expired[0]?.type).toBe('reset');
    if (late.ok) late.handle.close();
    expect(await h.core.subscribe({ vaultId: VAULT, actorId: 'owner' }, `thr_${'9'.repeat(26)}`, null, () => {})).toEqual({ ok: false, error: 'NOT_FOUND' });
    expect(await h.core.subscribe({ vaultId: VAULT, actorId: 'owner', workspaceId: `ws_${'9'.repeat(26)}` }, id, null, () => {})).toEqual({ ok: false, error: 'SCOPE_DENIED' });
    await h.core.dispose();
  });
});

describe('a document in a conversation without a case', () => {
  const REGION = { page: 1, x: 10, y: 20, w: 100, h: 12 };
  const ocrClient: OcrClient = {
    read: async () => ({
      ok: true,
      value: {
        fields: {
          brand: { text: 'Bosch', region: REGION, confidence: 0.97, perChar: [0.99] },
          modelNumber: { text: 'SMS4HVI33E', region: REGION, confidence: 0.98, perChar: [0.99] },
          purchaseDate: { text: '2024-03-02', region: REGION, confidence: 0.95, perChar: [0.99] },
        },
      },
    }),
  };

  async function attach(h: Awaited<ReturnType<typeof harness>>, threadId: string, text: string): Promise<Message> {
    const imported = await h.call('POST', '/v1/imports', { mime: 'image/png', contentBase64: 'iVBORw0KGgo=' });
    const sourceId = (imported.data as { sourceId: string }).sourceId;
    const res = await h.call('POST', `/v1/threads/${threadId}/messages`, text.length > 0 ? { text, sourceIds: [sourceId] } : { sourceIds: [sourceId] });
    await h.core.idle();
    const { replyId } = res.data as { replyId: string };
    return (await h.messages(threadId)).find((m) => m.id === replyId)!;
  }

  it('answers a question about the attached document, and offers one click to open a case from it', async () => {
    const h = await harness({ extra: { ocrClient } });
    const id = await h.newThread();
    const reply = await attach(h, id, 'When did I buy this?');
    expect(kinds(reply)).toEqual(['step:reading_document:done', 'line', 'card:capture', 'line', 'card:document_answer', 'choices']);
    expect(lineKeys(reply)).toEqual(['document_read', 'document_answer_shown']);
    const choices = reply.parts.find((p) => p.kind === 'choices');
    expect(choices).toMatchObject({ options: [{ intent: 'open_case', label: 'intent_open_case_from_attachment' }] });
    expect(((await h.call('GET', `/v1/threads/${id}`)).data as { thread: Thread }).thread.caseId).toBeNull();

    // One click opens the case; its objective comes from the reading, not from the question.
    await h.call('POST', `/v1/threads/${id}/choices`, { messageId: reply.id, index: 0 });
    await h.core.idle();
    const opened = (await h.messages(id)).at(-1)!;
    expect(lineKeys(opened)).toEqual(['case_opened']);
    const thread = ((await h.call('GET', `/v1/threads/${id}`)).data as { thread: Thread }).thread;
    expect(thread.caseId).toMatch(/^case_/);
    const theCase = (await h.call('GET', `/v1/cases/${thread.caseId}`)).data as { case: { objective: string } };
    expect(theCase.case.objective).toBe('Bosch SMS4HVI33E');
    await h.core.dispose();
  });

  it('a file with no words still offers to open a case, and keeps the owner words when they describe the case', async () => {
    const h = await harness({ extra: { ocrClient } });
    const id = await h.newThread();
    expect(kinds(await attach(h, id, ''))).toEqual(['step:reading_document:done', 'line', 'card:capture', 'choices']);
    const other = await h.newThread();
    const described = await attach(h, other, 'The dishwasher stopped working, here is its invoice');
    await h.call('POST', `/v1/threads/${other}/choices`, { messageId: described.id, index: 0 });
    await h.core.idle();
    const thread = ((await h.call('GET', `/v1/threads/${other}`)).data as { thread: Thread }).thread;
    const theCase = (await h.call('GET', `/v1/cases/${thread.caseId}`)).data as { case: { objective: string } };
    expect(theCase.case.objective).toBe('The dishwasher stopped working, here is its invoice');
    await h.core.dispose();
  });
});

describe('due check-ins', () => {
  it('post once into the case thread when the date comes, unread, with the outcome card', async () => {
    const h = await harness();
    const id = await h.newThread();
    await h.say(id, 'My fridge is noisy and stopped working');
    const caseId = ((await h.call('GET', `/v1/threads/${id}`)).data as { thread: Thread }).thread.caseId!;
    const today = new Date().toISOString().slice(0, 10);
    const later = await h.call('POST', `/v1/cases/${caseId}/decision`, { choice: 'repair', reason: 'cheaper', checkInDate: '2099-01-01', isException: false });
    expect(later.success).toBe(true);
    expect((await h.call('POST', '/v1/check-ins/run')).data).toEqual({ posted: 0 });

    const decision = (await h.call('GET', '/v1/decisions')).data as { decisions?: { id: string; revision: number }[] } | { id: string; revision: number }[];
    const first = Array.isArray(decision) ? decision[0]! : decision.decisions![0]!;
    const moved = await h.call('PATCH', `/v1/decisions/${first.id}`, { checkInDate: today }, { expectedRevision: first.revision });
    expect(moved.success).toBe(true);
    expect((await h.call('POST', '/v1/check-ins/run')).data).toEqual({ posted: 1 });
    expect((await h.call('POST', '/v1/check-ins/run')).data).toEqual({ posted: 0 });

    const due = (await h.messages(id)).at(-1)!;
    expect(due).toMatchObject({ role: 'app', origin: 'scheduler', replyTo: null });
    expect(kinds(due)).toEqual(['line', 'card:outcome_form']);
    expect(lineKeys(due)).toEqual(['check_in_due']);
    expect((await h.call('GET', '/v1/threads/unread')).data).toEqual({ counts: { [id]: 1 } });
    await h.core.dispose();
  });
});

describe('figures in the message that opens a case', () => {
  it('come back as quote and offer form cards, and nothing is stored', async () => {
    const h = await harness();
    const id = await h.newThread();
    const reply = await h.say(id, 'Washing machine stopped spinning. Repair quote 4500, new one 32000. Repair or replace?');
    expect(kinds(reply)).toEqual(['line', 'card:case_summary', 'step:preparing_view:done', 'openui', 'line', 'card:quote_form', 'card:offer_form']);
    expect(lineKeys(reply)).toEqual(['case_opened', 'figures_to_confirm']);
    const caseId = ((await h.call('GET', `/v1/threads/${id}`)).data as { thread: Thread }).thread.caseId!;
    const payload = (await h.call('GET', `/v1/cases/${caseId}`)).data as { offers: unknown[]; quote?: unknown };
    expect(payload.offers).toEqual([]);
    expect(payload.quote ?? null).toBeNull();
    await h.core.dispose();
  });

  it('the landing sentence opens a repair case with quote, offer and budget cards, storing nothing', async () => {
    const h = await harness();
    const id = await h.newThread();
    const reply = await h.say(
      id,
      'Our washing machine stopped draining. The repair shop quoted ₹6,500 to replace the drain pump. A new front-loader costs ₹32,000. My budget this month is ₹40,000.',
    );
    expect(kinds(reply)).toEqual(['line', 'card:case_summary', 'step:preparing_view:done', 'openui', 'line', 'card:quote_form', 'card:offer_form', 'card:envelope_form']);
    expect(lineKeys(reply)).toEqual(['case_opened', 'figures_to_confirm']);
    const caseId = ((await h.call('GET', `/v1/threads/${id}`)).data as { thread: Thread }).thread.caseId!;
    const payload = (await h.call('GET', `/v1/cases/${caseId}`)).data as { case: { template: string }; envelope: unknown };
    expect(payload.case.template).toBe('repair_or_replace');
    expect(payload.envelope ?? null).toBeNull();
    await h.core.dispose();
  });
});
