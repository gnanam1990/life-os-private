import { describe, expect, it } from 'vitest';
import { IpcTransport } from '../electron/index.js';

function recordingBridge() {
  const calls: Array<{ method: string; params: unknown }> = [];
  const bridge = {
    invoke: async (method: string, params: unknown) => {
      calls.push({ method, params });
      return { ok: true as const, value: { success: true, data: null, error: null, meta: {} } };
    },
  };
  return { calls, bridge };
}

describe('IpcTransport write options', () => {
  it('carries the page request id to the main process so a retried write replays', async () => {
    const { calls, bridge } = recordingBridge();
    const transport = new IpcTransport(bridge, 'vault_test');
    await transport.post('/v1/threads', { workspaceId: 'ws_1' }, { requestId: 'thread-create:abc123' });
    await transport.patch('/v1/cases/c_1', { state: 'closed' }, { requestId: 'case-close:abc123' });
    expect(calls).toEqual([
      { method: 'POST /v1/threads', params: { workspaceId: 'ws_1', vaultId: 'vault_test', requestId: 'thread-create:abc123' } },
      { method: 'PATCH /v1/cases/c_1', params: { state: 'closed', vaultId: 'vault_test', requestId: 'case-close:abc123' } },
    ]);
  });

  it('adds no request id when the page gives none', async () => {
    const { calls, bridge } = recordingBridge();
    await new IpcTransport(bridge, 'vault_test').post('/v1/cases', { title: 't' });
    expect(calls[0]?.params).toEqual({ title: 't', vaultId: 'vault_test' });
  });
});
