import type { APIRequestContext } from 'playwright';

// Chat thread journeys over the real service process (no UI): a thread is opened, an owner
// message gets its reply part by part over Server-Sent Events, typed approval words approve
// nothing, a choice runs its intent, and a replayed post creates nothing new.

type Check = (name: string, cond: boolean, detail?: string) => void;

interface Envelope<T> {
  success: boolean;
  data: T;
  error: { code: string } | null;
}

interface Part {
  id: string;
  kind: string;
  key?: string;
  cardType?: string;
  template?: string;
  options?: { intent: string }[];
}

interface Message {
  id: string;
  role: string;
  status: string;
  parts: Part[];
}

interface StreamFrame {
  type: string;
  event?: { kind: string; messageId: string; payload: { status?: string } };
}

const VAULT = 'vault_01ARZ3NDEKTSV4RRFFQ69G5FAV';

/** Read the SSE stream until `until` matches a frame or the time runs out. */
async function readStream(base: string, token: string, path: string, until: (f: StreamFrame) => boolean, ms = 15_000): Promise<StreamFrame[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const frames: StreamFrame[] = [];
  try {
    const res = await fetch(`${base}${path}`, {
      headers: { authorization: `Bearer ${token}`, 'x-vault-id': VAULT, 'x-actor-id': 'owner', accept: 'text/event-stream' },
      signal: controller.signal,
    });
    if (res.body === null) return frames;
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let end = buffer.indexOf('\n\n');
      while (end >= 0) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        const data = block.split('\n').find((l) => l.startsWith('data: '));
        if (data !== undefined) {
          const frame = JSON.parse(data.slice('data: '.length)) as StreamFrame;
          frames.push(frame);
          if (until(frame)) {
            await reader.cancel();
            return frames;
          }
        }
        end = buffer.indexOf('\n\n');
      }
    }
  } catch {
    // aborted on time-out; the caller checks what arrived
  } finally {
    clearTimeout(timer);
  }
  return frames;
}

export async function threadJourney(api: APIRequestContext, check: Check, rid: () => string, base: string, token: string): Promise<string> {
  await api.patch('/v1/settings', { headers: { 'x-request-id': rid() }, data: { APP_CURRENCY: 'INR' } });
  const ws = (await (await api.post('/v1/workspaces', { headers: { 'x-request-id': rid() }, data: { template: 'home', name: 'Home chat', modelRoute: 'states_only' } })).json()) as Envelope<{ id: string }>;
  const created = await api.post('/v1/threads', { headers: { 'x-request-id': rid() }, data: { workspaceId: ws.data.id } });
  const thread = (await created.json()) as Envelope<{ id: string; revision: number }>;
  check('T24 a thread is created', created.ok() && thread.success, JSON.stringify(thread).slice(0, 200));
  const threadId = thread.data.id;

  // The stream opens from the start, the message goes in, and the reply streams to completion.
  const postId = rid();
  const streaming = readStream(base, token, `/v1/threads/${threadId}/events?cursor=0`, (f) => f.event?.kind === 'message.status' && f.event.payload.status === 'complete');
  await new Promise((r) => setTimeout(r, 200));
  const posted = await api.post(`/v1/threads/${threadId}/messages`, { headers: { 'x-request-id': postId }, data: { text: 'My fridge stopped working and is noisy, repair quote 18,250' } });
  const postBody = (await posted.json()) as Envelope<{ messageId: string; replyId: string }>;
  const frames = await streaming;
  const kinds = frames.map((f) => f.event?.kind ?? f.type);
  check('T25 the reply streams over SSE part by part', postBody.success && kinds.includes('message.created') && kinds.filter((k) => k === 'part.added').length >= 3 && kinds.at(-1) === 'message.status', kinds.join(','));

  const page = (await (await api.get(`/v1/threads/${threadId}/messages`)).json()) as Envelope<{ messages: Message[] }>;
  const reply = page.data.messages.find((m) => m.id === postBody.data.replyId);
  const shape = (reply?.parts ?? []).map((p) => p.cardType ?? p.key ?? p.kind);
  check('T26 the reply opens a case with its summary card and board', reply?.status === 'complete' && shape.includes('case_opened') && shape.includes('case_summary') && shape.includes('openui'), shape.join(','));
  check('T27 no figure the owner typed is stored in the reply', reply !== undefined && !/18,?250/.test(JSON.stringify(reply.parts)));

  const replay = (await (await api.post(`/v1/threads/${threadId}/messages`, { headers: { 'x-request-id': postId }, data: { text: 'My fridge stopped working and is noisy, repair quote 18,250' } })).json()) as Envelope<{ replyId: string }>;
  const after = (await (await api.get(`/v1/threads/${threadId}/messages`)).json()) as Envelope<{ messages: Message[] }>;
  check('T28 a replayed post creates nothing new', replay.success && replay.data.replyId === postBody.data.replyId && after.data.messages.length === 2);

  // Typed approval words approve nothing.
  const yes = (await (await api.post(`/v1/threads/${threadId}/messages`, { headers: { 'x-request-id': rid() }, data: { text: 'yes go ahead' } })).json()) as Envelope<{ replyId: string }>;
  await readStream(base, token, `/v1/threads/${threadId}/events`, () => false, 1_500);
  const afterYes = (await (await api.get(`/v1/threads/${threadId}/messages`)).json()) as Envelope<{ messages: Message[] }>;
  const yesReply = afterYes.data.messages.find((m) => m.id === yes.data.replyId);
  check('T29 typed approval words approve nothing', yesReply?.parts[0]?.key === 'typed_text_approves_nothing' && !yesReply.parts.some((p) => p.template === 'sealed' && p.cardType !== 'approval'), JSON.stringify(yesReply?.parts ?? []).slice(0, 200));

  // An unclear message offers choices; a choice runs its intent.
  const unclear = (await (await api.post(`/v1/threads/${threadId}/messages`, { headers: { 'x-request-id': rid() }, data: { text: 'hmm' } })).json()) as Envelope<{ replyId: string }>;
  await readStream(base, token, `/v1/threads/${threadId}/events`, () => false, 1_500);
  const withChoices = (await (await api.get(`/v1/threads/${threadId}/messages`)).json()) as Envelope<{ messages: Message[] }>;
  const choiceMessage = withChoices.data.messages.find((m) => m.id === unclear.data.replyId);
  const options = choiceMessage?.parts.find((p) => p.kind === 'choices')?.options ?? [];
  const decideIndex = options.findIndex((o) => o.intent === 'decide');
  const chosen = (await (await api.post(`/v1/threads/${threadId}/choices`, { headers: { 'x-request-id': rid() }, data: { messageId: unclear.data.replyId, index: decideIndex } })).json()) as Envelope<{ replyId: string }>;
  await readStream(base, token, `/v1/threads/${threadId}/events`, () => false, 1_500);
  const final = (await (await api.get(`/v1/threads/${threadId}/messages`)).json()) as Envelope<{ messages: Message[] }>;
  const decided = final.data.messages.find((m) => m.id === chosen.data?.replyId);
  check('T30 a choice runs its intent: the sealed Decide card', decideIndex >= 0 && decided?.parts.some((p) => p.template === 'sealed' && p.cardType === 'decide') === true, JSON.stringify(decided?.parts ?? []).slice(0, 200));

  const poll = (await (await api.get(`/v1/threads/${threadId}/events?cursor=999999999`)).json()) as Envelope<{ frames: StreamFrame[] }>;
  check('T31 an expired cursor answers with a reset frame', poll.success && poll.data.frames[0]?.type === 'reset');
  return threadId;
}
