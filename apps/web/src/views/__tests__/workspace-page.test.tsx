// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Workspace } from '@lifeos/contracts';
import type { Transport } from '../../transport.js';
import { WorkspacePage, WorkspacesView } from '../workspaces-view.js';

afterEach(cleanup);

const WS_ID = `ws_${'4'.repeat(26)}`;

function workspace(overrides: Partial<Workspace> = {}): Workspace {
  return {
    id: WS_ID,
    vaultId: `vault_${'3'.repeat(26)}`,
    name: 'My car',
    template: 'vehicles',
    modelRoute: 'local',
    retentionDays: null,
    ...overrides,
  } as Workspace;
}

function transportWith(workspaces: readonly Workspace[]): Transport {
  const envelope = (data: unknown) => ({ ok: true as const, value: { success: true, data, error: null, meta: {} } });
  return {
    async get(path: string) {
      if (path === '/v1/workspaces') return envelope([...workspaces]);
      if (path === '/v1/cases') return envelope({ cases: [], countsByState: {} });
      return envelope(null);
    },
    async post() { return envelope({}); },
    async patch() { return envelope({}); },
    async put() { return envelope({}); },
  } as Transport;
}

describe('Workspace page', () => {
  it('shows the template by its human name in a card, never the raw slug', async () => {
    const { container } = render(<WorkspacePage transport={transportWith([workspace({ template: 'subscriptions' })])} id={WS_ID} />);

    expect(await screen.findByRole('heading', { level: 1, name: 'My car' })).toBeTruthy();
    expect(screen.getByText('Subscriptions')).toBeTruthy();
    expect(screen.queryByText(/\bsubscriptions\b/)).toBeNull();
    expect(container.querySelector('.lo-card')).not.toBeNull();
  });

  it('omits the template when the workspace has no named template', async () => {
    render(<WorkspacePage transport={transportWith([workspace({ template: 'custom' })])} id={WS_ID} />);

    expect(await screen.findByRole('heading', { level: 1, name: 'My car' })).toBeTruthy();
    expect(screen.queryByText(/custom/i)).toBeNull();
  });

  it('the workspace list names the template too, not the slug', async () => {
    render(<WorkspacesView transport={transportWith([workspace({ template: 'subscriptions' })])} />);

    expect(await screen.findByRole('link', { name: 'My car' })).toBeTruthy();
    expect(screen.queryByText(/\bsubscriptions\b/)).toBeNull();
  });
});
