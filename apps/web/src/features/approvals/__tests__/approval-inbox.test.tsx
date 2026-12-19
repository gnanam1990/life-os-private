// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Action } from '@lifeos/contracts';
import { prepare } from '@lifeos/core';
import type { Transport } from '../../../transport.js';
import { ApprovalInbox, type ExactActionDetails } from '../approval-inbox.js';

const NOW = '2026-12-19T12:00:00Z';

// The fixtures carry fixed timestamps; pin only the clock so the component's
// Date.now() reads the same moment. Timers stay real so waitFor still works.
beforeEach(() => {
  vi.useFakeTimers({ now: new Date(NOW), toFake: ['Date'] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const ACTOR = `prof_${'4'.repeat(26)}`;

function envelope(data: unknown) {
  return { success: true, data, error: null, meta: {} };
}

function transportWithActions(
  actions: readonly Action[],
  posts: { path: string; body: unknown }[] = [],
): Transport {
  return {
    async get(path: string) {
      if (path === '/v1/actions')
        return {
          ok: true,
          value: envelope({ actions, inbox: actions.filter((a) => a.state === 'awaiting_approval') }),
        };
      return { ok: false, error: 'not found' };
    },
    async post(path: string, body: unknown) {
      posts.push({ path, body });
      const action = actions[0];
      if (action && path === `/v1/actions/${action.id}/approve`) {
        return {
          ok: true,
          value: envelope({
            action: { ...action, state: 'authorized' },
            authorizationId: `auth_${action.proposalHash.slice(0, 16)}`,
          }),
        };
      }
      if (action && path === `/v1/actions/${action.id}/reject`)
        return { ok: true, value: envelope({ ...action, state: 'rejected' }) };
      if (path === '/v1/actions/prepare') return { ok: true, value: envelope({ action, details: {} }) };
      return { ok: false, error: 'not found' };
    },
    async patch() {
      return { ok: false, error: 'not used' };
    },
    async put() {
      return { ok: false, error: 'not used' };
    },
  };
}

export function exactDetails(
  amountMinor = 42000,
  exactMessage = 'Please confirm repair order RO-71 for one washing machine pump.',
): ExactActionDetails {
  return {
    recipient: 'provider support',
    item: 'Washing machine pump WX-1000-AB',
    quantity: 1,
    amount: { amountMinor, currency: 'INR' },
    exactMessage,
    permissions: ['send one message to the recipient'],
    validUntil: '2026-12-19T13:00:00.000Z',
  };
}

async function actionFor(details: ExactActionDetails, state: Action['state']): Promise<Action> {
  const preview = await prepare(details as unknown as Record<string, unknown>, NOW, 3600);
  return {
    id: `act_${'1'.repeat(26)}`,
    caseId: `case_${'2'.repeat(26)}`,
    level: 'external_commitment',
    kind: 'send_message',
    state,
    proposalHash: preview.hash,
    target: 'provider support',
    authorisedFields: ['recipient', 'item', 'quantity', 'amount', 'exactMessage'],
    expiresAt: preview.expiresAt,
    idempotencyKey: 'idem_test_action',
    providerRef: null,
    evidenceIds: [],
    vaultId: `vault_${'3'.repeat(26)}`,
    workspaceId: `ws_${'5'.repeat(26)}`,
    revision: 1,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

describe('W06: approval invalidated by a change', () => {
  it('the old approval cannot be used and before and after previews are shown', async () => {
    const before = exactDetails(42000);
    const after = exactDetails(
      43000,
      'Please confirm repair order RO-71 for one washing machine pump and a new inlet valve.',
    );
    const action = await actionFor(before, 'authorized');
    const posts: { path: string; body: unknown }[] = [];
    render(
      <ApprovalInbox
        transport={transportWithActions([action], posts)}
        approverId={ACTOR}
        previews={[{ actionId: action.id, approved: before, current: after }]}
      />,
    );

    expect(
      await screen.findByText('This changed after you approved it. Review the new version.'),
    ).toBeTruthy();
    expect(screen.getByText('A new decision is needed.')).toBeTruthy();
    expect(screen.getByTestId('approval-before-preview').textContent).toContain('420.00 INR');
    expect(screen.getByTestId('approval-current-preview').textContent).toContain('430.00 INR');
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Refresh approvals' }));
    await screen.findByText('This changed after you approved it. Review the new version.');
    expect(posts).toEqual([]);
  });
});

describe('approval inbox actions', () => {
  it('approve posts the exact revision and reports the one-use expiry', async () => {
    const details = exactDetails();
    const action = await actionFor(details, 'awaiting_approval');
    const posts: { path: string; body: unknown }[] = [];
    render(
      <ApprovalInbox
        transport={transportWithActions([action], posts)}
        approverId={ACTOR}
        previews={[{ actionId: action.id, approved: details, current: details }]}
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    expect(
      await screen.findByText(`Approved. This approval can be used once and expires at ${action.expiresAt}.`),
    ).toBeTruthy();
    expect(posts[0]?.path).toBe(`/v1/actions/${action.id}/approve`);
    expect(posts[0]?.body).toEqual({ approverId: ACTOR, expectedRevision: 1 });
  });

  it('editing warns first and prepares a new exact action instead of reusing the approval', async () => {
    const details = exactDetails();
    const action = await actionFor(details, 'awaiting_approval');
    const posts: { path: string; body: unknown }[] = [];
    render(
      <ApprovalInbox
        transport={transportWithActions([action], posts)}
        approverId={ACTOR}
        previews={[{ actionId: action.id, approved: details, current: details }]}
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    expect(screen.getByText('Editing makes this approval invalid. You will be asked again.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Exact message'), {
      target: { value: 'Please confirm a changed repair order.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Prepare edited action' }));

    await screen.findByText('Edited action prepared. The old approval is invalid.');
    const preparePost = posts.find((p) => p.path === '/v1/actions/prepare');
    expect(preparePost).toBeDefined();
    expect((preparePost?.body as { details: ExactActionDetails }).details.exactMessage).toBe(
      'Please confirm a changed repair order.',
    );
    expect(posts.some((p) => p.path === `/v1/actions/${action.id}/reject`)).toBe(true);
  });

  it('expired and used approvals read exactly and offer no action', async () => {
    const details = exactDetails();
    const expired = await actionFor(details, 'expired');
    const used = { ...(await actionFor(details, 'verified')), id: `act_${'6'.repeat(26)}` };
    render(
      <ApprovalInbox
        transport={transportWithActions([expired, used])}
        approverId={ACTOR}
        previews={[
          { actionId: expired.id, approved: details, current: details },
          { actionId: used.id, approved: details, current: details },
        ]}
      />,
    );

    expect(await screen.findByText('This approval has expired.')).toBeTruthy();
    expect(await screen.findByText('Already used.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('rejecting requires a reason and reports that nothing was sent', async () => {
    const details = exactDetails();
    const action = await actionFor(details, 'awaiting_approval');
    const posts: { path: string; body: unknown }[] = [];
    render(
      <ApprovalInbox
        transport={transportWithActions([action], posts)}
        approverId={ACTOR}
        previews={[{ actionId: action.id, approved: details, current: details }]}
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Reject' }));
    fireEvent.change(screen.getByLabelText('Reason for rejection'), {
      target: { value: 'The price is wrong' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm rejection' }));
    expect(await screen.findByText('Rejected. Nothing was sent.')).toBeTruthy();
    expect(posts[0]?.body).toEqual({ reason: 'The price is wrong' });
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('after approving, the inbox reloads and the approval cannot be pressed again', async () => {
    const details = exactDetails();
    const action = await actionFor(details, 'awaiting_approval');
    const posts: { path: string; body: unknown }[] = [];
    let current: Action[] = [action];
    const base = transportWithActions([action], posts);
    const transport: Transport = {
      ...base,
      async get(path: string) {
        if (path === '/v1/actions') return { ok: true, value: envelope({ actions: current, inbox: [] }) };
        return base.get(path);
      },
      async post(path: string, body: unknown) {
        const res = await base.post(path, body);
        if (path.endsWith('/approve')) current = [{ ...action, state: 'authorized', revision: 2 }];
        return res;
      },
    };
    render(<ApprovalInbox transport={transport} approverId={ACTOR} previews={[{ actionId: action.id, approved: details, current: details }]} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await screen.findByText(`Approved. This approval can be used once and expires at ${action.expiresAt}.`);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull());
    expect(posts.filter((p) => p.path.endsWith('/approve'))).toHaveLength(1);
  });
});

describe('fixed approval inbox', () => {
  it('contains no generated Renderer', async () => {
    const details = exactDetails();
    const action = await actionFor(details, 'awaiting_approval');
    const { container } = render(
      <ApprovalInbox
        transport={transportWithActions([action])}
        approverId={ACTOR}
        previews={[{ actionId: action.id, approved: details, current: details }]}
      />,
    );
    await screen.findByText('provider support');
    expect(screen.queryByTestId('openui-renderer')).toBeNull();
    expect(container.querySelector('[data-openui-renderer]')).toBeNull();
  });

  it('shows every exact field and the empty and error states', async () => {
    const details = exactDetails();
    const action = await actionFor(details, 'awaiting_approval');
    render(
      <ApprovalInbox
        transport={transportWithActions([action])}
        approverId={ACTOR}
        previews={[{ actionId: action.id, approved: details, current: details }]}
      />,
    );
    await screen.findByText('provider support');
    expect(screen.getByText('Washing machine pump WX-1000-AB')).toBeTruthy();
    expect(screen.getByText('420.00 INR')).toBeTruthy();
    expect(screen.getByText(details.exactMessage)).toBeTruthy();
    expect(screen.getByText('send one message to the recipient')).toBeTruthy();
    expect(screen.getByText(`Valid until ${details.validUntil}`)).toBeTruthy();
    cleanup();

    render(<ApprovalInbox transport={transportWithActions([])} approverId={ACTOR} previews={[]} />);
    expect(await screen.findByText('Nothing is waiting for your approval.')).toBeTruthy();
    cleanup();

    const failing: Transport = {
      async get() {
        return { ok: false, error: 'network' };
      },
      async post() {
        return { ok: false, error: 'network' };
      },
      async patch() {
        return { ok: false, error: 'network' };
      },
      async put() {
        return { ok: false, error: 'network' };
      },
    };
    render(<ApprovalInbox transport={failing} approverId={ACTOR} previews={[]} />);
    expect(await screen.findByText('Could not load approvals.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});
