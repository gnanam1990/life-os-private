import type { Message, MessagePart, Thread, Workspace } from '@lifeos/contracts';
import type { CasePayload } from '../../views/case/case-data.js';
import type { Transport } from '../../transport.js';

// Test fixtures for the chat UI. Ids follow the contract formats; values are made for the
// assertions and never appear in the product.

export const id = (prefix: string, ch: string): string => `${prefix}_${ch.repeat(26)}`;

export const THREAD_ID = id('thr', '1');
export const WS_ID = id('ws', '2');
export const CASE_ID = id('case', '3');
export const VAULT_ID = id('vault', '4');
export const OFFER_ID = id('offer', '5');

export function envelope(data: unknown) {
  return { success: true, data, error: null, meta: {} };
}

export function failure(code: string, message: string) {
  return { success: false, data: null, error: { code, message }, meta: {} };
}

export function thread(over: Partial<Thread> = {}): Thread {
  return {
    id: THREAD_ID,
    vaultId: VAULT_ID,
    workspaceId: WS_ID,
    caseId: null,
    title: 'Dishwasher repair',
    titleSource: 'code',
    pinned: false,
    archivedAt: null,
    lastMessageAt: '2026-12-19T10:00:00Z',
    unreadAppMessages: 0,
    revision: 1,
    createdAt: '2026-12-19T09:00:00Z',
    updatedAt: '2026-12-19T10:00:00Z',
    ...over,
  };
}

export function workspace(over: Partial<Workspace> = {}): Workspace {
  return { id: WS_ID, name: 'Home assets', modelRoute: 'states_only', ...over } as Workspace;
}

let partCounter = 0;
export function partId(): string {
  partCounter += 1;
  const n = String(partCounter).padStart(26, '0').replace(/[ILOU]/g, '0');
  return `part_${n}`;
}

export function message(over: Partial<Message> & { parts: MessagePart[] }): Message {
  return {
    id: id('msg', 'A'),
    threadId: THREAD_ID,
    seq: 1,
    role: 'app',
    status: 'complete',
    origin: 'reply',
    replyTo: id('msg', 'B'),
    requestId: 'req-1',
    createdAt: '2026-12-19T10:00:00Z',
    updatedAt: '2026-12-19T10:00:00Z',
    ...over,
  };
}

export function ownerMessage(text: string, over: Partial<Message> = {}): Message {
  return message({ id: id('msg', 'B'), role: 'owner', origin: 'owner', replyTo: null, seq: 1, parts: [{ id: partId(), kind: 'owner_text', text }], ...over });
}

const money = (amountMinor: number) => ({ amountMinor, currency: 'INR' });

export function casePayload(over: Partial<CasePayload> = {}): CasePayload {
  return {
    case: {
      id: CASE_ID,
      vaultId: VAULT_ID,
      workspaceId: WS_ID,
      template: 'repair_or_replace',
      state: 'open',
      objective: 'Repair or replace the dishwasher',
      currency: 'INR',
      lockedItemIds: [],
      missing: [],
      revision: 2,
      createdAt: '2026-12-19T09:00:00Z',
      updatedAt: '2026-12-19T09:30:00Z',
    },
    workspaceName: 'Home assets',
    offers: [
      {
        id: OFFER_ID,
        caseId: CASE_ID,
        seller: 'Appliance Mart',
        condition: 'new',
        match: 'exact',
        url: 'https://shop.invalid/listing',
        price: { value: money(4200000), label: 'observed', observedAt: '2026-12-19T09:10:00Z' },
        delivery: { value: money(0), label: 'observed' },
        installation: { value: null, label: 'missing' },
        discount: { value: money(0), label: 'observed' },
        title: 'Dishwasher 60 cm',
        sourceEndpoint: '/v1/lookup',
        runId: 'run-1',
        vaultId: VAULT_ID,
        createdAt: '2026-12-19T09:10:00Z',
        updatedAt: '2026-12-19T09:10:00Z',
        rating: 4.4,
        reviewCount: 120,
        fetchedAt: '2026-12-19T09:10:00Z',
        excluded: false,
        revision: 1,
      },
    ],
    envelope: { id: id('env', '6'), caseId: CASE_ID, amount: money(5000000), tightMargin: money(500000), revision: 1 },
    quote: null,
    tripComponents: [],
    decision: null,
    watches: [],
    documents: [],
    ...over,
  } as unknown as CasePayload;
}

export interface Call {
  method: string;
  path: string;
  body?: unknown;
  requestId?: string | undefined;
}

/** A transport answering from a route table ("GET /path" or "/path" for GET). */
export function routeTransport(routes: Record<string, unknown>, calls: Call[] = []): Transport {
  const answer = (method: string, path: string): { ok: true; value: unknown } | { ok: false; error: string } => {
    const bare = path.split('?')[0] as string;
    const value = routes[`${method} ${path}`] ?? routes[`${method} ${bare}`] ?? (method === 'GET' ? (routes[path] ?? routes[bare]) : undefined);
    if (value === undefined) return { ok: true, value: method === 'GET' ? failure('NOT_FOUND', 'no such record') : envelope({}) };
    return { ok: true, value };
  };
  return {
    async get(path) {
      calls.push({ method: 'GET', path });
      return answer('GET', path);
    },
    async post(path, body, options) {
      calls.push({ method: 'POST', path, body, requestId: options?.requestId });
      return answer('POST', path);
    },
    async patch(path, body, options) {
      calls.push({ method: 'PATCH', path, body, requestId: options?.requestId });
      return answer('PATCH', path);
    },
    async put(path, body) {
      calls.push({ method: 'PUT', path, body });
      return answer('PUT', path);
    },
  };
}
