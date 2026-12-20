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

  // Video round, PRD US-13: the draft call's Receipt row belongs to the case the studio drafts for.
  it('sends the case id so the draft call is listed on that case\'s Receipt', async () => {
    const bodies: unknown[] = [];
    const ok = { success: true, data: { text: 'Hello' }, error: null, meta: {} };
    const transport: Transport = { ...refusing({ code: 'X', message: 'x' }), post: async (_path, body) => (bodies.push(body), { ok: true as const, value: ok }) };
    const caseId = `case_${'1'.repeat(26)}`;
    expect(await requestDraft(transport, { caseId, purpose: 'reply', route: 'local', previewedText: 'x', previewHash: 'a'.repeat(64) })).toEqual({ ok: true, text: 'Hello' });
    expect(bodies[0]).toMatchObject({ caseId });
  });
});
