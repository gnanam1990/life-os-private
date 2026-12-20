// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { casePayload, envelope, routeTransport } from '../chat/__tests__/fixtures.js';
import { Decide } from '../features/first-case/decide.js';
import { WorkspaceSetupScreen, type WorkspaceCreatePayload } from '../features/workspace-setup/workspace-setup-screen.js';
import { OfferForm } from '../views/case/offer-form.js';
import { PreferencesForm } from '../views/preferences-form.js';

// QA 0.1.0, round 2: small items found on the patched desktop build.

afterEach(cleanup);

describe('Settings, Preferences', () => {
  it('shows the saved market, currency and spend cap in the fields', async () => {
    const transport = routeTransport({ '/v1/settings': envelope({ APP_MARKET: 'IN', APP_CURRENCY: 'INR', MONID_MAX_COST: 0.05 }) });
    render(<PreferencesForm transport={transport} />);
    await waitFor(() => expect((screen.getByLabelText('Market (two letters)') as HTMLInputElement).value).toBe('IN'));
    expect((screen.getByLabelText('Currency (three letters)') as HTMLInputElement).value).toBe('INR');
    expect((screen.getByLabelText('Monid spend cap per lookup (USD)') as HTMLInputElement).value).toBe('0.05');
  });
});

describe('Workspace setup', () => {
  it('hides the setup form once the workspace is created, and offers to set up another', async () => {
    const onCreate = vi.fn<(payload: WorkspaceCreatePayload) => Promise<void>>(async () => undefined);
    render(<WorkspaceSetupScreen status="success" onCreate={onCreate} />);
    fireEvent.change(screen.getByLabelText('Workspace name'), { target: { value: 'Home' } });
    fireEvent.click(screen.getByRole('button', { name: 'Prepare proposal' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create workspace' }));
    await screen.findByText('Workspace created. It is empty. Nothing is shared.');
    expect(screen.queryByLabelText('Workspace name')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Create workspace' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Set up another workspace' }));
    expect((screen.getByLabelText('Workspace name') as HTMLInputElement).value).toBe('');
  });
});

describe('Offer form', () => {
  it('two offer forms on one screen never share an id', () => {
    const props = { transport: routeTransport({}), data: casePayload(), reload: () => undefined };
    const { container } = render(
      <>
        <OfferForm {...props} formId="enter-offer" />
        <OfferForm {...props} />
      </>,
    );
    const ids = [...container.querySelectorAll('form')].map((f) => f.id).filter((v) => v !== '');
    expect(ids).toEqual(['enter-offer']);
  });
});

describe('Decide', () => {
  const options = [{ id: 'repair', label: 'Repair', valid: true }];
  it('offers no watch choice when the case has no active watch', () => {
    render(<Decide options={options} onSave={() => undefined} hasWatch={false} />);
    expect(screen.queryByText('Keep the watch')).toBeNull();
  });
  it('offers pause, keep or stop when a watch is active', () => {
    render(<Decide options={options} onSave={() => undefined} hasWatch />);
    expect(screen.getByText('Keep the watch')).toBeTruthy();
  });
});
