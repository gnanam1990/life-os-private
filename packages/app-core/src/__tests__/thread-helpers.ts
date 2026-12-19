import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { ApiEnvelope, Message, MessageReader, Ports, SecretName } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { createLifeOs, type CoreRequest, type LifeOs } from '../core.js';

export const VAULT = `vault_${'0'.repeat(25)}T`;

export interface Harness {
  core: LifeOs;
  workspaceId: string;
  call(method: string, path: string, body?: unknown, extra?: Partial<CoreRequest['context']> & { query?: Record<string, string> }): Promise<ApiEnvelope>;
  newThread(): Promise<string>;
  /** Post text, wait for the reply to finish, return the reply message. */
  say(threadId: string, text: string, requestId?: string): Promise<Message>;
  messages(threadId: string): Promise<Message[]>;
}

export function makePorts(dir: string, keys: Map<string, Uint8Array>, extra: Partial<Ports> = {}): Ports {
  return {
    clock: { now: () => new Date(), timezone: () => 'UTC' },
    dbFactory: new NodeDbFactory(dir),
    keyProvider: {
      async getVaultKey(vaultId: string) {
        const existing = keys.get(vaultId);
        if (existing) return { ok: true as const, value: existing };
        return { ok: false as const, error: 'NOT_FOUND' as const };
      },
      async createVaultKey(vaultId: string) {
        const key = crypto.getRandomValues(new Uint8Array(32));
        keys.set(vaultId, key);
        return key;
      },
      async deleteVaultKey(vaultId: string) {
        keys.delete(vaultId);
      },
    },
    secretStore: {
      async has(name: SecretName) {
        void name;
        return false;
      },
      async get() {
        return null;
      },
      async set() {},
      async delete() {},
    },
    httpClient: {
      async request() {
        return { ok: false as const, error: 'NETWORK' as const };
      },
    },
    ...extra,
  };
}

let counter = 0;
export const rid = (): string => `req-${Date.now()}-${++counter}-${Math.random().toString(36).slice(2)}`;

export async function harness(options: { modelRoute?: 'states_only' | 'text_with_preview' | 'local' | 'none'; reader?: MessageReader; extra?: Partial<Ports>; currency?: boolean } = {}): Promise<Harness> {
  const keys = new Map<string, Uint8Array>();
  const dir = join(tmpdir(), `lifeos-thread-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const ports = makePorts(dir, keys, { ...(options.reader !== undefined ? { messageReader: options.reader } : {}), ...options.extra });
  await ports.keyProvider.createVaultKey(VAULT);
  const core = createLifeOs(ports);
  const call: Harness['call'] = (method, path, body, extra = {}) => {
    const { query, ...context } = extra;
    return core.handle({
      method,
      path,
      ...(body !== undefined ? { body } : {}),
      ...(query !== undefined ? { query } : {}),
      context: { actorId: 'owner', vaultId: VAULT, requestId: rid(), ...context },
    });
  };
  if (options.currency !== false) await call('PATCH', '/v1/settings', { APP_CURRENCY: 'INR' });
  const ws = await call('POST', '/v1/workspaces', { template: 'home', name: 'Home', modelRoute: options.modelRoute ?? 'states_only' });
  if (!ws.success) throw new Error('workspace not created');
  const workspaceId = (ws.data as { id: string }).id;
  const messages = async (threadId: string): Promise<Message[]> => {
    const res = await call('GET', `/v1/threads/${threadId}/messages`);
    return (res.data as { messages: Message[] }).messages;
  };
  return {
    core,
    workspaceId,
    call,
    async newThread() {
      const res = await call('POST', '/v1/threads', { workspaceId });
      if (!res.success) throw new Error('thread not created');
      return (res.data as { id: string }).id;
    },
    async say(threadId, text, requestId) {
      const res = await call('POST', `/v1/threads/${threadId}/messages`, { text }, requestId !== undefined ? { requestId } : {});
      if (!res.success) throw new Error(`post failed: ${res.error.code}`);
      await core.idle();
      const { replyId } = res.data as { replyId: string };
      const all = await messages(threadId);
      const reply = all.find((m) => m.id === replyId);
      if (reply === undefined) throw new Error('reply missing');
      return reply;
    },
    messages,
  };
}

export function lineKeys(message: Message): string[] {
  return message.parts.flatMap((p) => (p.kind === 'line' ? [p.origin === 'code' ? p.key : `model:${p.text}`] : []));
}

export function kinds(message: Message): string[] {
  return message.parts.map((p) => (p.kind === 'card' ? `card:${p.cardType}` : p.kind === 'step' ? `step:${p.label}:${p.state}` : p.kind));
}
