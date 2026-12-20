// @vitest-environment jsdom
import '../../../components/ui/__tests__/dom-setup.js';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceSetupScreen, type WorkspaceCreatePayload } from '../workspace-setup-screen.js';

// QA pass of 0.1.0: every workspace was created with the route "States only", so the message
// reader never ran on the local model and an unclear message always got choices. 04-UIUX-SPEC
// Settings: the route is one of States only, Text with preview, Local or None; Health reads None
// and cannot be changed. Records were shown as kept 365 days while the vault keeps them until
// the owner deletes them.

afterEach(cleanup);

// The route choice is checked before Create: once created, the setup form gives way to the confirmation.
async function prepareAndCreate(template: string, pick?: string, beforeCreate?: () => void): Promise<WorkspaceCreatePayload> {
  const onCreate = vi.fn<(payload: WorkspaceCreatePayload) => void>();
  render(<WorkspaceSetupScreen onCreate={onCreate} />);
  fireEvent.change(screen.getByLabelText(/Workspace name/), { target: { value: 'My workspace' } });
  fireEvent.change(screen.getByLabelText(/Closest template/), { target: { value: template } });
  fireEvent.click(screen.getByRole('button', { name: /Prepare proposal/ }));
  if (pick !== undefined) fireEvent.click(screen.getByRole('radio', { name: new RegExp(pick) }));
  beforeCreate?.();
  fireEvent.click(screen.getByRole('button', { name: 'Create workspace' }));
  await screen.findByRole('status');
  return onCreate.mock.calls[0]![0];
}

describe('workspace model route', () => {
  it('offers the four routes and starts on Local, which keeps text on this device', async () => {
    const payload = await prepareAndCreate('home', undefined, () => {
      expect(screen.getByRole('radio', { name: /States only/ })).toBeTruthy();
      expect(screen.getByRole('radio', { name: /Text with preview/ })).toBeTruthy();
      expect(screen.getByRole('radio', { name: /None/ })).toBeTruthy();
    });
    expect(payload.modelRoute).toBe('local');
  });

  it('creates with the route the owner picks', async () => {
    const payload = await prepareAndCreate('home', 'States only');
    expect(payload.modelRoute).toBe('states_only');
  });

  it('Health uses no model and cannot be changed', async () => {
    const payload = await prepareAndCreate('health', undefined, () => {
      expect(screen.getByText('Health uses no model. This cannot be changed.')).toBeTruthy();
      expect(screen.queryByRole('radio', { name: /Local/ })).toBeNull();
    });
    expect(payload.modelRoute).toBe('none');
  });

  it('says records are kept until the owner deletes them', () => {
    render(<WorkspaceSetupScreen onCreate={() => {}} />);
    fireEvent.change(screen.getByLabelText(/Workspace name/), { target: { value: 'My workspace' } });
    fireEvent.click(screen.getByRole('button', { name: /Prepare proposal/ }));
    expect(screen.getByText('Until you delete them')).toBeTruthy();
    expect(screen.queryByText('365 days')).toBeNull();
  });
});
