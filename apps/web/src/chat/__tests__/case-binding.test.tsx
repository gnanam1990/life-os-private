// @vitest-environment jsdom
import '../../components/ui/__tests__/dom-setup.js';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Thread, ThreadStreamFrame } from '@lifeos/contracts';
import type { Transport } from '../../transport.js';
import { useCaseRecord } from '../cards/use-record.js';
import { EMPTY_THREAD_STATE, threadReducer } from '../data/thread-state.js';
import { useThread } from '../data/use-thread.js';
import { ThreadProvider } from '../thread-context.js';
import { CASE_ID, casePayload, envelope, id, message, ownerMessage, partId, thread, THREAD_ID } from './fixtures.js';

// "Open a case from this": the reply opens a case and binds the thread to it on the server. The
// open conversation must pick that up at once (header title, board, cards and composer all read
// the thread's case) without the owner reloading the page.

afterEach(cleanup);

function event(cursor: string, messageId: string, payload: unknown, kind = 'part.added'): ThreadStreamFrame {
  return { type: 'event', event: { cursor, threadId: THREAD_ID, messageId, kind, at: '2026-12-19T10:00:01Z', payload } } as ThreadStreamFrame;
}

const reply = message({ id: id('msg', 'C'), seq: 2, status: 'running', parts: [] });
const caseOpenedLine = () => ({ id: partId(), kind: 'line', origin: 'code', key: 'case_opened', refs: { case: CASE_ID } });

describe('thread state binds the opened case', () => {
  it('keeps the bound case when a snapshot read before the case opened lands afterwards', () => {
    let s = threadReducer(EMPTY_THREAD_STATE, { type: 'loaded', thread: thread({ caseId: null }), messages: [reply], hasMore: false });
    s = threadReducer(s, { type: 'frames', frames: [event('c1', reply.id, { part: caseOpenedLine() })] });
    expect(s.thread?.caseId).toBe(CASE_ID);
    // The snapshot the send asked for was read on the server before the reply opened the case.
    s = threadReducer(s, { type: 'loaded', thread: thread({ caseId: null }), messages: [reply], hasMore: false });
    expect(s.thread?.caseId).toBe(CASE_ID);
  });

  it('binds from a whole message carried by the stream, not only from single parts', () => {
    const s0 = threadReducer(EMPTY_THREAD_STATE, { type: 'loaded', thread: thread({ caseId: null }), messages: [], hasMore: false });
    const whole = { ...reply, status: 'complete', parts: [caseOpenedLine()] };
    const s1 = threadReducer(s0, { type: 'frames', frames: [event('c1', reply.id, { message: whole }, 'message.added')] });
    expect(s1.thread?.caseId).toBe(CASE_ID);
  });

  it('asks for a fresh thread read once the stream binds a case, and the read clears the request', () => {
    let s = threadReducer(EMPTY_THREAD_STATE, { type: 'loaded', thread: thread({ caseId: null }), messages: [reply], hasMore: false });
    expect(s.needsThreadRead).toBe(false);
    s = threadReducer(s, { type: 'frames', frames: [event('c1', reply.id, { part: caseOpenedLine() })] });
    expect(s.needsThreadRead).toBe(true);
    s = threadReducer(s, { type: 'loaded', thread: thread({ caseId: CASE_ID, title: 'Fridge stopped cooling' }), messages: [reply], hasMore: false });
    expect(s.needsThreadRead).toBe(false);
    expect(s.thread?.title).toBe('Fridge stopped cooling');
  });
});

/** A host whose thread row changes when the reply opens a case, with a live event stream. */
function liveHost() {
  let row: Thread = thread({ caseId: null, title: 'New conversation' });
  let push: ((frame: unknown) => void) | null = null;
  const transport: Transport = {
    async get(path) {
      if (path.startsWith(`/v1/threads/${THREAD_ID}/events`)) return { ok: true, value: envelope({ frames: [], cursor: 'c0' }) };
      if (path.startsWith(`/v1/threads/${THREAD_ID}`)) return { ok: true, value: envelope({ thread: row, messages: [ownerMessage('Open a case from this'), reply], hasMore: false }) };
      if (path === `/v1/cases/${CASE_ID}`) return { ok: true, value: envelope(casePayload()) };
      return { ok: true, value: { success: false, data: null, error: { code: 'NOT_FOUND', message: 'no such record' }, meta: {} } };
    },
    async post() {
      return { ok: true, value: envelope({}) };
    },
    async patch() {
      return { ok: true, value: envelope({}) };
    },
    async put() {
      return { ok: true, value: envelope({}) };
    },
    subscribe(_path, _cursor, onEvent) {
      push = onEvent;
      return () => {
        push = null;
      };
    },
  };
  return {
    transport,
    openCase() {
      // The server binds the thread first, then writes the reply's "Case opened" line.
      row = { ...row, caseId: CASE_ID, title: 'Fridge stopped cooling', revision: row.revision + 1 };
      push?.(event('c1', reply.id, { part: caseOpenedLine() }));
    },
    get streaming() {
      return push !== null;
    },
  };
}

function CaseState() {
  const state = useCaseRecord((p) => p.case);
  return <p data-testid="case-state">{state.state === 'gone' ? state.reason : state.state === 'ready' ? `case ${state.record.objective}` : state.state}</p>;
}

function Conversation({ transport }: { transport: Transport }) {
  const thread = useThread(transport, THREAD_ID);
  const t = thread.data.thread;
  return (
    <ThreadProvider transport={transport} threadId={THREAD_ID} caseId={t?.caseId ?? null} workspaces={[]} openBoard={() => {}} openReceipt={() => {}}>
      <h1>{t?.title ?? 'loading'}</h1>
      <p data-testid="board">{t?.caseId !== null && t?.caseId !== undefined ? 'board available' : 'no board'}</p>
      <CaseState />
    </ThreadProvider>
  );
}

describe('an open conversation after "Open a case from this"', () => {
  it('shows the new case in the header, board and cards without a reload', async () => {
    const host = liveHost();
    render(<Conversation transport={host.transport} />);
    await waitFor(() => expect(host.streaming).toBe(true));
    expect(screen.getByRole('heading').textContent).toBe('New conversation');
    expect(screen.getByTestId('case-state').textContent).toBe('This conversation has no case yet.');

    act(() => host.openCase());

    await waitFor(() => expect(screen.getByRole('heading').textContent).toBe('Fridge stopped cooling'));
    expect(screen.getByTestId('board').textContent).toBe('board available');
    await waitFor(() => expect(screen.getByTestId('case-state').textContent).toMatch(/^case /));
  });
});

// The page reads a snapshot, then opens the stream. A reply can finish in between: the stream
// must start from the snapshot's cursor (the server's "from now" would drop those events).
describe('a reply that finishes between the snapshot and the stream', () => {
  it('a snapshot gives the state its cursor when it has none, and never moves a known one back', () => {
    let s = threadReducer(EMPTY_THREAD_STATE, { type: 'loaded', thread: thread(), messages: [reply], hasMore: false, cursor: '7' });
    expect(s.cursor).toBe('7');
    s = threadReducer(s, { type: 'frames', frames: [event('9', reply.id, { part: caseOpenedLine() })] });
    s = threadReducer(s, { type: 'loaded', thread: thread(), messages: [reply], hasMore: false, cursor: '8' });
    expect(s.cursor).toBe('9');
  });

  it('subscribes from the snapshot cursor and shows the finished reply', async () => {
    const cursors: (string | null)[] = [];
    const transport: Transport = {
      async get(path) {
        if (path.startsWith(`/v1/threads/${THREAD_ID}/events`)) return { ok: true, value: envelope({ frames: [], cursor: '3' }) };
        if (path.startsWith(`/v1/threads/${THREAD_ID}`)) return { ok: true, value: { ...envelope({ thread: thread(), messages: [reply], hasMore: false }), meta: { revision: 1, cursor: '3' } } };
        return { ok: true, value: { success: false, data: null, error: { code: 'NOT_FOUND', message: 'no such record' }, meta: {} } };
      },
      async post() {
        return { ok: true, value: envelope({}) };
      },
      async patch() {
        return { ok: true, value: envelope({}) };
      },
      async put() {
        return { ok: true, value: envelope({}) };
      },
      subscribe(_path, cursor, onEvent) {
        cursors.push(cursor);
        // The server replays what was stored after the cursor: here the reply's last events.
        if (cursor === '3') queueMicrotask(() => onEvent(event('4', reply.id, { status: 'complete' }, 'message.status')));
        return () => {};
      },
    };
    function Status() {
      const t = useThread(transport, THREAD_ID);
      return <p data-testid="status">{t.data.messages.find((m) => m.id === reply.id)?.status ?? 'none'}</p>;
    }
    render(<Status />);
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('complete'));
    expect(cursors[0]).toBe('3');
  });
});
