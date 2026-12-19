import { describe, expect, it } from 'vitest';
import type { ThreadStreamFrame } from '@lifeos/contracts';
import { createSseParser, encodeSseFrame, frameCursor } from '../sse.js';
import { subscribeHttp } from '../http-subscribe.js';

const THREAD = `thr_${'0'.repeat(26)}`;
const MESSAGE = `msg_${'0'.repeat(26)}`;

function event(cursor: string): ThreadStreamFrame {
  return {
    type: 'event',
    event: { cursor, threadId: THREAD, messageId: MESSAGE, kind: 'message.status', at: '2026-12-19T00:00:00.000Z', payload: { status: 'running' } },
  };
}

describe('SSE framing', () => {
  it('encodes id, event and one data line, and parses it back across chunk splits', () => {
    const text = encodeSseFrame(event('7')) + encodeSseFrame({ type: 'heartbeat', cursor: '7' });
    expect(text.startsWith('id: 7\nevent: thread\ndata: {')).toBe(true);
    const parser = createSseParser();
    const out: ThreadStreamFrame[] = [];
    for (let i = 0; i < text.length; i += 9) out.push(...parser.push(text.slice(i, i + 9)));
    expect(out).toEqual([event('7'), { type: 'heartbeat', cursor: '7' }]);
    expect(out.map(frameCursor)).toEqual(['7', '7']);
  });

  it('drops comments, other event names, broken JSON and frames outside the contract', () => {
    const parser = createSseParser();
    const frames = parser.push(
      ': keep-alive\r\n\r\nevent: other\ndata: {}\n\nevent: thread\ndata: {nope\n\nevent: thread\ndata: {"type":"event"}\n\nevent: thread\ndata: {"type":"reset","reason":"cursor_expired","cursor":"3"}\n\n',
    );
    expect(frames).toEqual([{ type: 'reset', reason: 'cursor_expired', cursor: '3' }]);
  });
});

function streamResponse(chunks: string[]): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const c of chunks) controller.enqueue(new TextEncoder().encode(c));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

describe('subscribeHttp', () => {
  it('sends the headers, reconnects from the last cursor and never applies a frame twice', async () => {
    const urls: string[] = [];
    const accepts: string[] = [];
    let calls = 0;
    const fetchImpl = (async (url: string, init?: RequestInit) => {
      urls.push(url);
      accepts.push(String((init?.headers as Record<string, string>)['accept']));
      calls += 1;
      if (calls === 1) return streamResponse([encodeSseFrame(event('1')), encodeSseFrame(event('2'))]);
      return streamResponse([encodeSseFrame(event('2')), encodeSseFrame(event('3'))]);
    }) as typeof fetch;
    const got: string[] = [];
    const errors: string[] = [];
    const close = subscribeHttp({
      baseUrl: 'http://127.0.0.1:1/',
      path: `/v1/threads/${THREAD}/events`,
      cursor: null,
      headers: { authorization: 'Bearer t' },
      onFrame: (f) => got.push(frameCursor(f)),
      onError: (e) => errors.push(e),
      fetchImpl,
      retryMs: 5,
    });
    await new Promise((r) => setTimeout(r, 60));
    close();
    expect(got.slice(0, 3)).toEqual(['1', '2', '3']);
    expect(urls[0]).toBe(`http://127.0.0.1:1/v1/threads/${THREAD}/events`);
    expect(urls[1]).toContain('cursor=2');
    expect(accepts[0]).toBe('text/event-stream');
    expect(errors[0]).toBe('SOURCE_UNAVAILABLE');
  });

  it('stops for good on a refusal that a retry cannot fix', async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      return new Response(JSON.stringify({ success: false, error: { code: 'NOT_FOUND' } }), { status: 404 });
    }) as unknown as typeof fetch;
    const errors: string[] = [];
    subscribeHttp({ baseUrl: 'http://x', path: '/p', cursor: '4', headers: {}, onFrame: () => {}, onError: (e) => errors.push(e), fetchImpl, retryMs: 5 });
    await new Promise((r) => setTimeout(r, 40));
    expect(calls).toBe(1);
    expect(errors).toEqual(['NOT_FOUND']);
  });

  it('retries after a network failure until closed', async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      throw new Error('offline');
    }) as unknown as typeof fetch;
    const close = subscribeHttp({ baseUrl: 'http://x', path: '/p', cursor: null, headers: {}, onFrame: () => {}, fetchImpl, retryMs: 5 });
    await new Promise((r) => setTimeout(r, 40));
    close();
    const seen = calls;
    await new Promise((r) => setTimeout(r, 30));
    expect(seen).toBeGreaterThan(1);
    expect(calls).toBe(seen);
  });
});
