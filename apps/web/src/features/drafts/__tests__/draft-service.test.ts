import { describe, expect, it } from 'vitest';
import type { Transport } from '../../../transport.js';
import { requestDraft } from '../draft-service.js';

// QA 0.1.0: a refused draft (the panic lock) read "draft response did not include text",
// hiding the reason. The service's own message is shown instead.
function refusing(error: { code: string; message: string }): Transport {
  const value = { success: false, data: null, error: { ...error, fields: {} }, meta: {} };
  return {
    get: async () => ({ ok: true as const, value }),
    post: async () => ({ ok: true as const, value }),
    patch: async () => ({ ok: true as const, value }),
    put: async () => ({ ok: true as const, value }),
  };
}

describe('requestDraft', () => {
  it('says the app is locked when the service refuses with LOCKED', async () => {
    const res = await requestDraft(refusing({ code: 'LOCKED', message: 'panic lock engaged' }), { purpose: 'reply', route: 'local', previewedText: 'x', previewHash: 'a'.repeat(64) });
    expect(res).toEqual({ ok: false, error: expect.stringMatching(/locked/i) });
  });

  it('passes on the service message for any other refusal', async () => {
    const res = await requestDraft(refusing({ code: 'NOT_SET_UP', message: 'no drafting endpoint is set up' }), { purpose: 'reply', route: 'local', previewedText: 'x', previewHash: 'a'.repeat(64) });
    expect(res).toEqual({ ok: false, error: 'no drafting endpoint is set up' });
  });
});
