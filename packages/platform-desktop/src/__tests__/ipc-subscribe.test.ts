import { describe, expect, it } from 'vitest';
import type { ThreadStreamFrame } from '@lifeos/contracts';
import { IpcTransport, type IpcBridge } from '../electron/ipc-transport.js';

const VAULT = `vault_${'0'.repeat(25)}D`;

function bridge(result: { ok: boolean; error?: string }, frames: unknown[]) {
  const calls: { streamId: string; path: string; cursor: string | null; vaultId: string }[] = [];
  let unsubscribed = 0;
  const b: IpcBridge = {
    invoke: async () => ({ ok: true, value: null }),
    async subscribe(streamId, path, cursor, vaultId, onFrame) {
      calls.push({ streamId, path, cursor, vaultId });
      for (const f of frames) onFrame(f);
      return { ...result, unsubscribe: () => (unsubscribed += 1) };
    },
  };
  return { b, calls, unsubscribed: () => unsubscribed };
}

describe('IpcTransport.subscribe', () => {
  it('passes the stream to the bridge and forwards only frames the contract accepts', async () => {
    const good: ThreadStreamFrame = { type: 'heartbeat', cursor: '4' };
    const { b, calls, unsubscribed } = bridge({ ok: true }, [good, { type: 'nonsense' }]);
    const got: ThreadStreamFrame[] = [];
    const close = new IpcTransport(b, VAULT).subscribe(`/v1/threads/thr_${'0'.repeat(26)}/events`, '3', (f) => got.push(f));
    await new Promise((r) => setTimeout(r, 0));
    expect(calls[0]).toMatchObject({ cursor: '3', vaultId: VAULT });
    expect(got).toEqual([good]);
    close();
    expect(unsubscribed()).toBe(1);
  });

  it('reports a refusal and a missing bridge', async () => {
    const errors: string[] = [];
    const { b } = bridge({ ok: false, error: 'SCOPE_DENIED' }, []);
    new IpcTransport(b, VAULT).subscribe('/v1/threads/x/events', null, () => {}, (e) => errors.push(e));
    await new Promise((r) => setTimeout(r, 0));
    new IpcTransport({ invoke: async () => ({ ok: true, value: null }) }, VAULT).subscribe('/p', null, () => {}, (e) => errors.push(e));
    expect(errors).toEqual(['SCOPE_DENIED', 'SOURCE_UNAVAILABLE']);
  });

  it('closes a stream that was closed before the bridge answered', async () => {
    const { b, unsubscribed } = bridge({ ok: true }, []);
    const close = new IpcTransport(b, VAULT).subscribe('/p', null, () => {});
    close();
    await new Promise((r) => setTimeout(r, 0));
    expect(unsubscribed()).toBe(1);
  });
});
