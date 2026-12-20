// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App, type View } from '../../../app.js';
import type { Transport } from '../../../transport.js';
import { LockSensitiveControl, RecoveryBackupPanel, RecoveryRestorePanel, RecoveryScreen, RecoveryShell } from '../index.js';

afterEach(cleanup);

beforeEach(() => {
  localStorage.clear();
});

function envelope(data: unknown) {
  return { success: true, data, error: null, meta: {} };
}

function transportWith(routes: Record<string, unknown>, posts?: { path: string; body: unknown }[]): Transport {
  return {
    async get(path: string) {
      return { ok: true as const, value: routes[path] ?? envelope(null) };
    },
    async post(path: string, body: unknown) {
      posts?.push({ path, body });
      const route = routes[`POST ${path}`];
      return { ok: true as const, value: route ?? envelope({}) };
    },
    async patch() {
      return { ok: true as const, value: envelope({}) };
    },
    async put() {
      return { ok: true as const, value: envelope({}) };
    },
  };
}

const APP_VIEWS: readonly View[] = ['today', 'cases', 'open-case', 'plans', 'watchlist', 'decisions', 'vaults', 'receipt', 'settings', 'standard', 'approvals', 'workspaces', 'recovery', 'voice'];
// Every screen mounts the full app shell three times; the budget covers a loaded parallel run.
const EVERY_SCREEN_TIMEOUT_MS = 30_000;

describe('panic lock control', () => {
  it('is reachable from every screen at 375, 768 and 1440 px', async () => {
    for (const width of [375, 768, 1440]) {
      Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
      for (const view of APP_VIEWS) {
        const transport = transportWith({ '/v1/cases': envelope({ cases: [], countsByState: {} }) });
        render(
          <RecoveryShell transport={transport}>
            <App transport={transport} initialView={view} />
          </RecoveryShell>,
        );
        await screen.findAllByRole('main');
        expect(screen.getByRole('button', { name: 'Panic lock' })).toBeTruthy();
        cleanup();
      }
    }
  }, EVERY_SCREEN_TIMEOUT_MS);

  it('W14: pressing the panic lock during work locks the app and disables outside actions', async () => {
    const posts: { path: string; body: unknown }[] = [];
    const transport = transportWith({ 'POST /v1/lock': envelope({ locked: true }) }, posts);
    const activate = { calls: 0 };
    render(
      <RecoveryShell transport={transport}>
        <LockSensitiveControl
          label="Look up prices"
          onActivate={() => {
            activate.calls += 1;
          }}
        />
      </RecoveryShell>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Panic lock' }));
    expect(await screen.findByText('The app is locked.')).toBeTruthy();
    expect(posts.map((p) => p.path)).toEqual(['/v1/lock']);

    const outside = screen.getByRole('button', { name: 'Look up prices' });
    expect(outside).toHaveProperty('disabled', true);
    fireEvent.click(outside);
    expect(activate.calls).toBe(0);
  });

  it('unlock requires the device sign-in confirmation before outside actions return', async () => {
    const posts: { path: string; body: unknown }[] = [];
    const transport = transportWith(
      {
        'POST /v1/lock': envelope({ locked: true }),
        'POST /v1/unlock': envelope({ locked: false }),
      },
      posts,
    );
    render(
      <RecoveryShell transport={transport}>
        <LockSensitiveControl label="Look up prices" onActivate={() => {}} />
      </RecoveryShell>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Panic lock' }));
    await screen.findByText('The app is locked.');
    fireEvent.click(screen.getByRole('button', { name: 'I completed device sign-in' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Look up prices' })).toHaveProperty('disabled', false));
    expect(posts.map((p) => p.path)).toEqual(['/v1/lock', '/v1/unlock']);
  });
});

describe('recovery screen', () => {
  it('shows backup and restore controls on the recovery screen', () => {
    const transport = transportWith({});
    render(<RecoveryScreen transport={transport} />);
    expect(screen.getByRole('heading', { name: 'Recovery' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create backup' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Restore into a new profile' })).toBeTruthy();
  });
});

describe('backup flow', () => {
  const recoveryKey = 'ab'.repeat(32);
  const backupJson = JSON.stringify({ format: 'lifeos-backup', version: 1, vaultId: `vault_${'A'.repeat(26)}`, ciphertext: 'encrypted' });
  const backupBase64 = btoa(backupJson);

  it('creates a real backup, downloads it under a redacted file name, and shows the recovery key once', async () => {
    const posts: { path: string; body: unknown }[] = [];
    const transport = transportWith({ 'POST /v1/backup': envelope({ backupBase64, version: 1, recoveryKey }) }, posts);
    const first = render(<RecoveryBackupPanel transport={transport} />);
    fireEvent.click(screen.getByRole('button', { name: 'Create backup' }));
    expect(await screen.findByText(recoveryKey)).toBeTruthy();
    expect(posts).toEqual([{ path: '/v1/backup', body: {} }]);
    expect((screen.getByRole('button', { name: 'Create backup' }) as HTMLButtonElement).disabled).toBe(true);

    const download = screen.getByRole('button', { name: 'Download backup file' });
    expect(download.getAttribute('data-download-filename')).toMatch(/^lifeos-vault-backup-\d{4}-\d{2}-\d{2}\.lifeos-backup$/);
    expect(download.getAttribute('data-download-filename')).not.toContain('vault_');
    expect(document.body.textContent).not.toContain(backupBase64);
    expect(document.body.innerHTML).not.toContain('blob:');
    fireEvent.click(screen.getByRole('button', { name: 'I saved the recovery key' }));
    expect(document.body.textContent).not.toContain(recoveryKey);
    expect((screen.getByRole('button', { name: 'Create backup' }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByRole('button', { name: 'Download backup file' })).toBeTruthy();
    first.unmount();

    render(<RecoveryBackupPanel transport={transport} />);
    fireEvent.click(screen.getByRole('button', { name: 'Create backup' }));
    await screen.findByText('The recovery key was shown once and cannot be shown again.');
    expect(document.body.textContent).not.toContain(recoveryKey);
  });

  it('private display blocks the first backup before the one-time recovery key can be consumed', async () => {
    const posts: { path: string; body: unknown }[] = [];
    const transport = transportWith({ 'POST /v1/backup': envelope({ backupBase64, version: 1, recoveryKey }) }, posts);
    render(<RecoveryBackupPanel transport={transport} privateDisplay={true} />);
    fireEvent.click(screen.getByRole('button', { name: 'Create backup' }));
    await screen.findByText('Turn off private display before the first backup so the recovery key can be shown once.');
    expect(posts).toEqual([]);
    expect(document.body.textContent).not.toContain(recoveryKey);
  });
});

describe('restore flow', () => {
  it('W15: restores a backup into a new empty profile without echoing the recovery key', async () => {
    const backupJson = JSON.stringify({ format: 'lifeos-backup', version: 1, vaultId: `vault_${'A'.repeat(26)}`, ciphertext: 'encrypted' });
    const recoveryKey = 'cd'.repeat(32);
    const posts: { path: string; body: unknown }[] = [];
    const transport = transportWith(
      { 'POST /v1/restore': envelope({ restored: 7, revocationsAppliedFirst: true }) },
      posts,
    );
    render(<RecoveryRestorePanel transport={transport} />);

    const file = new File([backupJson], 'lifeos-vault-backup-2026-12-19.lifeos-backup', { type: 'application/json' });
    fireEvent.change(screen.getByLabelText('Backup file'), { target: { files: [file] } });
    fireEvent.change(screen.getByLabelText('Recovery key'), { target: { value: recoveryKey } });
    fireEvent.click(screen.getByRole('button', { name: 'Restore into a new profile' }));

    expect(await screen.findByText('Restore complete: 7 records restored.')).toBeTruthy();
    expect(screen.getByText('Revocations were applied before connections could be enabled.')).toBeTruthy();
    expect(posts).toHaveLength(1);
    expect(posts[0]?.path).toBe('/v1/restore');
    const body = posts[0]?.body as { backupBase64: string; recoveryKey: string };
    expect(atob(body.backupBase64)).toBe(backupJson);
    expect(body.recoveryKey).toBe(recoveryKey);
    expect(document.body.textContent).not.toContain(recoveryKey);
  });

  it('shows the service refusal when the wrong recovery key is used', async () => {
    const transport = transportWith({
      'POST /v1/restore': { success: false, data: null, error: { code: 'VALIDATION_FAILED', message: 'recovery key rejected', fields: {} }, meta: {} },
    });
    render(<RecoveryRestorePanel transport={transport} />);
    const file = new File(['{}'], 'backup.lifeos-backup', { type: 'application/json' });
    fireEvent.change(screen.getByLabelText('Backup file'), { target: { files: [file] } });
    fireEvent.change(screen.getByLabelText('Recovery key'), { target: { value: 'ef'.repeat(32) } });
    fireEvent.click(screen.getByRole('button', { name: 'Restore into a new profile' }));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'recovery key rejected');
  });
});

describe('a lock that outlived the app (QA 0.1.0)', () => {
  it('shows the app as locked when the service says it is locked on start', async () => {
    const transport = transportWith({ '/v1/lock': envelope({ locked: true }) });
    render(
      <RecoveryShell transport={transport}>
        <p>work</p>
      </RecoveryShell>,
    );
    await waitFor(() => expect(screen.getByTestId('recovery-shell').getAttribute('data-locked')).toBe('true'));
  });
});
