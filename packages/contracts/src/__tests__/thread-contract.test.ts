import { describe, expect, it } from 'vitest';
import {
  MessagePartSchema,
  MessageSchema,
  ReadMessageOutputSchema,
  ROUTES,
  ThreadEventSchema,
  ThreadStreamFrameSchema,
} from '../index.js';

const U = (n: number): string => `01J${String(n).padStart(23, '0')}`;
const at = '2030-03-01T09:00:00Z';

const part = (extra: Record<string, unknown>) => ({ id: `part_${U(9)}`, ...extra });

const ownerMessage = (parts: unknown[]) => ({
  id: `msg_${U(1)}`,
  threadId: `thr_${U(1)}`,
  seq: 1,
  role: 'owner',
  status: 'complete',
  origin: 'owner',
  replyTo: null,
  requestId: 'req-1',
  parts,
  createdAt: at,
  updatedAt: at,
});

const appMessage = (parts: unknown[]) => ({
  ...ownerMessage(parts),
  id: `msg_${U(2)}`,
  seq: 2,
  role: 'app',
  origin: 'reply',
  replyTo: `msg_${U(1)}`,
});

const routeFor = (method: string, path: string) => {
  const found = ROUTES.find((r) => r.method === method && r.path === path);
  if (!found) throw new Error(`route missing: ${method} ${path}`);
  return found;
};

describe('model-written reply lines', () => {
  const modelLine = (text: string) => part({ kind: 'line', origin: 'model', text, fallbackKey: 'lookup_done' });

  it('accepts short prose without figures', () => {
    expect(MessagePartSchema.safeParse(modelLine('Here are the offers next to your envelope.')).success).toBe(true);
  });

  it.each([
    ['a price', 'The cheapest offer is $640.'],
    ['a bare amount', 'It costs 640 in total.'],
    ['a date', 'Valid until 2 January.'],
    ['a currency sign', 'Under budget by €.'],
    ['an email address', 'Write to shop@example.test about it.'],
    ['a url', 'See https://example.test for details.'],
  ])('refuses a line carrying %s', (_label, text) => {
    expect(MessagePartSchema.safeParse(modelLine(text)).success).toBe(false);
  });

  it('refuses a model line without a code fallback key', () => {
    expect(MessagePartSchema.safeParse(part({ kind: 'line', origin: 'model', text: 'Done.' })).success).toBe(false);
  });

  it('code lines carry only id refs, never values', () => {
    const ok = part({ kind: 'line', origin: 'code', key: 'case_opened', refs: { case: `case_${U(1)}` } });
    const value = part({ kind: 'line', origin: 'code', key: 'case_opened', refs: { amount: '640.00' } });
    expect(MessagePartSchema.safeParse(ok).success).toBe(true);
    expect(MessagePartSchema.safeParse(value).success).toBe(false);
  });
});

describe('parts', () => {
  it('a card is referenced by kind and id', () => {
    const card = part({ kind: 'card', template: 'summary', cardType: 'case_opened', ref: { kind: 'case', id: `case_${U(1)}` } });
    expect(MessagePartSchema.safeParse(card).success).toBe(true);
    expect(MessagePartSchema.safeParse({ ...card, figure: 640 }).success).toBe(false);
  });

  it('the sealed template holds only the fixed sealed views', () => {
    const sealed = (cardType: string) =>
      part({ kind: 'card', template: 'sealed', cardType, ref: { kind: 'action', id: `act_${U(1)}` } });
    expect(MessagePartSchema.safeParse(sealed('approval')).success).toBe(true);
    expect(MessagePartSchema.safeParse(sealed('offer')).success).toBe(false);
  });

  it('an openui block has a program or a fallback, not both and not neither', () => {
    const base = { kind: 'openui', caseId: `case_${U(1)}`, group: 'compare' };
    expect(MessagePartSchema.safeParse(part({ ...base, program: 'root = Stack([])' })).success).toBe(true);
    expect(MessagePartSchema.safeParse(part({ ...base, fallback: 'invalid_twice' })).success).toBe(true);
    expect(MessagePartSchema.safeParse(part(base)).success).toBe(false);
    expect(MessagePartSchema.safeParse(part({ ...base, program: 'x', fallback: 'invalid_twice' })).success).toBe(false);
  });

  it('choices use the closed intent set, up to five options', () => {
    const option = { intent: 'open_case', refs: {}, label: 'choice_open_case' };
    expect(MessagePartSchema.safeParse(part({ kind: 'choices', options: [option, { ...option, intent: 'open_library' }] })).success).toBe(true);
    expect(MessagePartSchema.safeParse(part({ kind: 'choices', options: [{ ...option, intent: 'buy_now' }] })).success).toBe(false);
    expect(MessagePartSchema.safeParse(part({ kind: 'choices', options: Array(6).fill(option) })).success).toBe(false);
  });

  it('an error part carries a known code', () => {
    expect(MessagePartSchema.safeParse(part({ kind: 'error', code: 'NOT_SET_UP', retryable: false })).success).toBe(true);
    expect(MessagePartSchema.safeParse(part({ kind: 'error', code: 'OOPS', retryable: true })).success).toBe(false);
  });
});

describe('messages', () => {
  it('owner messages hold only owner text and attachments', () => {
    const text = part({ kind: 'owner_text', text: 'repair quote 240, valid to 2 Jan' });
    expect(MessageSchema.safeParse(ownerMessage([text])).success).toBe(true);
    const line = part({ kind: 'line', origin: 'code', key: 'help', refs: {} });
    expect(MessageSchema.safeParse(ownerMessage([line])).success).toBe(false);
  });

  it('app messages never hold owner text', () => {
    expect(MessageSchema.safeParse(appMessage([part({ kind: 'owner_text', text: 'yes' })])).success).toBe(false);
  });

  it('role and origin agree, and a reply names what it answers', () => {
    expect(MessageSchema.safeParse({ ...appMessage([]), origin: 'owner' }).success).toBe(false);
    expect(MessageSchema.safeParse({ ...appMessage([]), replyTo: null }).success).toBe(false);
    expect(MessageSchema.safeParse({ ...appMessage([]), origin: 'scheduler', replyTo: null }).success).toBe(true);
  });
});

describe('thread events and frames', () => {
  const event = (kind: string, payload: unknown) => ({
    cursor: '1',
    threadId: `thr_${U(1)}`,
    messageId: `msg_${U(2)}`,
    kind,
    at,
    payload,
  });

  it('payload matches the event kind', () => {
    expect(ThreadEventSchema.safeParse(event('message.status', { status: 'stopped' })).success).toBe(true);
    expect(ThreadEventSchema.safeParse(event('part.added', { status: 'stopped' })).success).toBe(false);
    expect(ThreadEventSchema.safeParse(event('message.created', { message: appMessage([]) })).success).toBe(true);
  });

  it('a created message must be the event message', () => {
    const other = { ...appMessage([]), id: `msg_${U(3)}` };
    expect(ThreadEventSchema.safeParse(event('message.created', { message: other })).success).toBe(false);
  });

  it('frames are events, heartbeats or resets', () => {
    const e = event('message.status', { status: 'complete' });
    expect(ThreadStreamFrameSchema.safeParse({ type: 'event', event: e }).success).toBe(true);
    expect(ThreadStreamFrameSchema.safeParse({ type: 'heartbeat', cursor: '1' }).success).toBe(true);
    expect(ThreadStreamFrameSchema.safeParse({ type: 'reset', reason: 'cursor_expired', cursor: '9' }).success).toBe(true);
    expect(ThreadStreamFrameSchema.safeParse({ type: 'event', event: { ...e, kind: 'typing' } }).success).toBe(false);
  });
});

describe('"Read a message" output', () => {
  it('accepts a closed intent with slot placeholders and optional prose', () => {
    expect(ReadMessageOutputSchema.safeParse({ intent: 'add_quote', slotRefs: { amount: '[slot_1]' } }).success).toBe(true);
    expect(ReadMessageOutputSchema.safeParse({ intent: 'add_quote', slotRefs: {}, replyText: 'Adding that quote to this case.' }).success).toBe(true);
  });

  it('drops any intent, slot value or prose outside the rules', () => {
    expect(ReadMessageOutputSchema.safeParse({ intent: 'approve', slotRefs: {} }).success).toBe(false);
    expect(ReadMessageOutputSchema.safeParse({ intent: 'add_quote', slotRefs: { amount: '240' } }).success).toBe(false);
    expect(ReadMessageOutputSchema.safeParse({ intent: 'add_quote', slotRefs: {}, replyText: 'That is 240.' }).success).toBe(false);
    expect(ReadMessageOutputSchema.safeParse({ intent: 'add_quote', slotRefs: {}, extra: true }).success).toBe(false);
  });
});

describe('thread routes', () => {
  it('every thread route is in the table', () => {
    const expected = [
      ['GET', '/v1/threads'],
      ['POST', '/v1/threads'],
      ['GET', '/v1/threads/unread'],
      ['GET', '/v1/threads/{id}'],
      ['PATCH', '/v1/threads/{id}'],
      ['GET', '/v1/threads/{id}/messages'],
      ['POST', '/v1/threads/{id}/messages'],
      ['GET', '/v1/threads/{id}/events'],
      ['POST', '/v1/threads/{id}/messages/{mid}/stop'],
      ['POST', '/v1/threads/{id}/messages/{mid}/parts/{pid}/retry'],
      ['POST', '/v1/threads/{id}/choices'],
      ['GET', '/v1/thread-links'],
    ];
    for (const [method, path] of expected) expect(() => routeFor(method!, path!)).not.toThrow();
  });

  it('posting a message needs text or attachments', () => {
    const route = routeFor('POST', '/v1/threads/{id}/messages');
    expect(route.request.safeParse({ text: 'look up prices' }).success).toBe(true);
    expect(route.request.safeParse({ sourceIds: [`src_${U(1)}`] }).success).toBe(true);
    expect(route.request.safeParse({}).success).toBe(false);
    expect(route.request.safeParse({ text: 'yes', approve: true }).success).toBe(false);
  });

  it('a thread patch changes something and never sets a case', () => {
    const route = routeFor('PATCH', '/v1/threads/{id}');
    expect(route.request.safeParse({ pinned: true }).success).toBe(true);
    expect(route.request.safeParse({}).success).toBe(false);
    expect(route.request.safeParse({ caseId: `case_${U(1)}` }).success).toBe(false);
  });

  it('a choice is picked by index within the five options', () => {
    const route = routeFor('POST', '/v1/threads/{id}/choices');
    expect(route.request.safeParse({ messageId: `msg_${U(2)}`, index: 0 }).success).toBe(true);
    expect(route.request.safeParse({ messageId: `msg_${U(2)}`, index: 5 }).success).toBe(false);
  });

  it('posting a message answers with both ids at once', () => {
    const route = routeFor('POST', '/v1/threads/{id}/messages');
    const ok = { success: true, data: { messageId: `msg_${U(1)}`, replyId: `msg_${U(2)}` }, error: null, meta: {} };
    expect(route.response.safeParse(ok).success).toBe(true);
  });
});
