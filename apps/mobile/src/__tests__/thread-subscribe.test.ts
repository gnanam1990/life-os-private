import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Ports, ThreadStreamFrame } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { composeMobile } from '../compose.js';
import { InProcessTransport } from '../transport.js';

const VAULT = `vault_${'0'.repeat(25)}M`;

function ports(): Ports {
  const keys = new Map<string, Uint8Array>();
  return {
    clock: { now: () => new Date(), timezone: () => 'UTC' },
    dbFactory: new NodeDbFactory(mkdtempSync(join(tmpdir(), 'lifeos-mobile-thread-'))),
    keyProvider: {
      async getVaultKey(id: string) {
        const k = keys.get(id);
        return k ? { ok: true as const, value: k } : { ok: false as const, error: 'NOT_FOUND' as const };
      },
      async createVaultKey(id: string) {
        const k = crypto.getRandomValues(new Uint8Array(32));
        keys.set(id, k);
        return k;
      },
      async deleteVaultKey(id: string) {
        keys.delete(id);
      },
    },
    secretStore: { has: async () => false, get: async () => null, set: async () => {}, delete: async () => {} },
    httpClient: { request: async () => ({ ok: false as const, error: 'NETWORK' as const }) },
  };
}

describe('InProcessTransport.subscribe', () => {
  it('delivers thread frames in process and stops after close', async () => {
    const p = ports();
    await p.keyProvider.createVaultKey(VAULT);
    const core = composeMobile(p);
    const transport = new InProcessTransport(core, VAULT);
    const ws = (await transport.post('/v1/workspaces', { template: 'home', name: 'Home', modelRoute: 'states_only' })) as { ok: true; value: { data: { id: string } } };
    const thread = (await transport.post('/v1/threads', { workspaceId: ws.value.data.id })) as { ok: true; value: { data: { id: string } } };
    const threadId = thread.value.data.id;

    const frames: ThreadStreamFrame[] = [];
    const close = transport.subscribe(`/v1/threads/${threadId}/events`, null, (f) => frames.push(f));
    await new Promise((r) => setTimeout(r, 10));
    await transport.post(`/v1/threads/${threadId}/messages`, { text: 'help' });
    await core.idle();
    expect(frames.some((f) => f.type === 'event' && f.event.kind === 'message.status')).toBe(true);
    close();
    const seen = frames.length;
    await transport.post(`/v1/threads/${threadId}/messages`, { text: 'help' });
    await core.idle();
    expect(frames.length).toBe(seen);

    const errors: string[] = [];
    transport.subscribe('/v1/cases/x/events', null, () => {}, (e) => errors.push(e));
    transport.subscribe(`/v1/threads/thr_${'9'.repeat(26)}/events`, null, () => {}, (e) => errors.push(e));
    await new Promise((r) => setTimeout(r, 20));
    expect(errors).toEqual(['NOT_FOUND', 'NOT_FOUND']);
    await core.dispose();
  });
});
