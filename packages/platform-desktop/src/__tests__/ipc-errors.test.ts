import { describe, expect, it } from 'vitest';
import { IpcTransport } from '../electron/index.js';

function bridgeReplying(value: unknown) {
  return { invoke: async () => ({ ok: true as const, value }) };
}

const refused = { success: false, data: null, error: { code: 'VALIDATION_FAILED', message: 'ask about a stored amount or date', fields: {} }, meta: {} };

describe('IpcTransport refused replies', () => {
  it('reports a refused envelope as a failure with the status and the server message, as the HTTP shell does', async () => {
    const transport = new IpcTransport(bridgeReplying(refused), 'vault_test');
    expect(await transport.request('POST', '/v1/voice/questions', { transcript: 'x' })).toEqual({
      ok: false,
      status: 422,
      error: 'VALIDATION_FAILED: ask about a stored amount or date',
    });
    expect(await transport.post('/v1/voice/questions', { transcript: 'x' })).toEqual({ ok: false, error: 'VALIDATION_FAILED: ask about a stored amount or date' });
    expect(await transport.get('/v1/cases')).toEqual({ ok: false, error: 'VALIDATION_FAILED: ask about a stored amount or date' });
  });

  it('names a refusal without a message by its code', async () => {
    const transport = new IpcTransport(bridgeReplying({ success: false, data: null, error: { code: 'LOCKED' }, meta: {} }));
    expect(await transport.get('/v1/cases')).toEqual({ ok: false, error: 'LOCKED: request refused' });
  });

  it('passes a successful envelope through unchanged', async () => {
    const ok = { success: true, data: { a: 1 }, error: null, meta: {} };
    expect(await new IpcTransport(bridgeReplying(ok)).request('GET', '/v1/cases')).toEqual({ ok: true, status: 200, value: ok });
  });

  it('keeps the main-process error when the bridge itself fails', async () => {
    const transport = new IpcTransport({ invoke: async () => ({ ok: false as const, error: 'MAIN_PROCESS_ERROR' as const }) });
    expect(await transport.get('/v1/cases')).toEqual({ ok: false, error: 'MAIN_PROCESS_ERROR' });
  });
});
