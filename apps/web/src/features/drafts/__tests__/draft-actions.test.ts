// @vitest-environment jsdom
// Regression tests for the PR #33 review findings: the approved route reaches the
// service, and a mailto hand-off is recorded only after the owner confirms it.
import { ROUTES } from '@lifeos/contracts';
import { describe, expect, it } from 'vitest';
import type { Transport } from '../../../transport.js';
import { createDraftPreview } from '../../../../../../packages/model/src/drafts/index.js';
import { approvePreview, confirmMailHandoff, launchMailApp, type DraftStatus, type DraftStudioControl } from '../draft-actions.js';

const endpoints = {
  hosted: { baseUrl: 'https://hosted-model.invalid', model: 'hosted-draft-model' },
  local: { baseUrl: 'http://127.0.0.1:11434', model: 'local-draft-model' },
};

function recordingTransport() {
  const calls: { method: string; path: string; body: unknown }[] = [];
  const answer = { ok: true as const, value: { success: true, data: { text: 'Draft text.' }, error: null, meta: {} } };
  const transport: Transport = {
    async get(path) {
      calls.push({ method: 'GET', path, body: undefined });
      return { ok: false as const, error: 'not reachable in this test' };
    },
    async post(path, body) {
      calls.push({ method: 'POST', path, body });
      return answer;
    },
    async patch(path, body) {
      calls.push({ method: 'PATCH', path, body });
      return answer;
    },
    async put(path, body) {
      calls.push({ method: 'PUT', path, body });
      return answer;
    },
  };
  return { transport, calls };
}

function control(transport: Transport, statuses: DraftStatus[]): DraftStudioControl {
  return {
    transport,
    caseId: `case_${'1'.repeat(26)}`,
    approverId: `prof_${'2'.repeat(26)}`,
    endpoints,
    purpose: 'reply',
    route: 'text_with_preview',
    sourceText: 'Please confirm the delivery date.',
    recipient: 'owner@example.test',
    subject: 'Delivery',
    draftText: 'When will the part arrive?',
    setPreview: () => undefined,
    setDraftText: () => undefined,
    setStatus: (status) => statuses.push(status),
    setBusy: () => undefined,
  };
}

const draftRequestSchema = ROUTES.find((r) => r.method === 'POST' && r.path === '/v1/drafts')?.request;

describe('approving a preview', () => {
  it('sends the approved route, so local and hosted previews make distinct, valid requests', async () => {
    const bodies: unknown[] = [];
    for (const route of ['text_with_preview', 'local'] as const) {
      const preview = await createDraftPreview({ text: 'Please confirm the delivery date.', route, endpoints });
      if (!preview.ok) throw new Error('preview failed');
      const { transport, calls } = recordingTransport();
      await approvePreview(control(transport, []), preview.value);
      const body = calls.find((c) => c.path === '/v1/drafts')?.body;
      expect(body).toMatchObject({ route });
      expect(draftRequestSchema?.safeParse(body).success).toBe(true);
      bodies.push(body);
    }
    expect(bodies[0]).not.toEqual(bodies[1]);
  });

  it('the draft contract refuses a request without a route', () => {
    expect(draftRequestSchema?.safeParse({ purpose: 'reply', previewedText: 'x', previewHash: 'y' }).success).toBe(false);
  });
});

describe('mailto hand-off', () => {
  it('opening the mail app records nothing', async () => {
    const { transport, calls } = recordingTransport();
    const statuses: DraftStatus[] = [];
    expect(await launchMailApp(control(transport, statuses))).toBe(true);
    expect(calls).toEqual([]);
    expect(statuses.at(-1)?.text).toMatch(/Nothing is recorded until you confirm/);
  });

  it('the owner confirmation starts the recording through the action machine', async () => {
    const { transport, calls } = recordingTransport();
    const statuses: DraftStatus[] = [];
    await confirmMailHandoff(control(transport, statuses));
    expect(calls[0]).toMatchObject({ method: 'GET', path: `/v1/cases/case_${'1'.repeat(26)}` });
    // The case read fails in this transport, so nothing is claimed as handed off.
    expect(statuses.at(-1)?.kind).toBe('error');
  });
});
