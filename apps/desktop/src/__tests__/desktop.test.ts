import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { openVault } from '@lifeos/store';
import { KeyProvider, PosixAutostart, secretStoreFor, type SecretStore } from '@lifeos/platform-desktop/node';
import { buildNotificationPayload, windowOptions, IpcTransport } from '@lifeos/platform-desktop/electron';

const tmpDirs: string[] = [];
function tmpDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'lifeos-m14-'));
  tmpDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tmpDirs.length > 0) rmSync(tmpDirs.pop() ?? '', { recursive: true, force: true });
});

class MemorySecretStore implements SecretStore {
  private readonly entries = new Map<string, string>();
  get(service: string, account: string): string | null {
    return this.entries.get(`${service}/${account}`) ?? null;
  }
  set(service: string, account: string, secret: string): void {
    this.entries.set(`${service}/${account}`, secret);
  }
  delete(service: string, account: string): void {
    this.entries.delete(`${service}/${account}`);
  }
}

describe('key store', () => {
  it('round trips a generated vault key and reuses it on later opens', () => {
    const store = new MemorySecretStore();
    const provider = new KeyProvider(store);
    const first = provider.getOrCreateVaultKey();
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(provider.getOrCreateVaultKey()).toBe(first);
    store.delete('vault', 'database');
    expect(provider.getOrCreateVaultKey()).not.toBe(first);
  });

  it('round trips through the real macOS keychain', () => {
    if (process.platform !== 'darwin') return;
    const store = secretStoreFor(process.platform);
    expect(store).not.toBeNull();
    if (!store) return;
    const account = `test-${Date.now()}`;
    store.set('vault-test', account, 'k'.repeat(64));
    expect(store.get('vault-test', account)).toBe('k'.repeat(64));
    store.delete('vault-test', account);
    expect(store.get('vault-test', account)).toBeNull();
  });

  it('the wrong key fails to open the database', async () => {
    const dir = tmpDir();
    const factory = new NodeDbFactory(dir);
    const key = new Uint8Array(32).fill(7);
    const opened = await openVault(factory, 'case-files', key, []);
    expect(opened.ok).toBe(true);
    if (opened.ok) await opened.value.db.close();

    const wrong = new Uint8Array(32).fill(9);
    const bad = await openVault(factory, 'case-files', wrong, []);
    expect(bad).toEqual({ ok: false, error: 'WRONG_KEY' });

    const again = await openVault(factory, 'case-files', key, []);
    expect(again.ok).toBe(true);
    if (again.ok) await again.value.db.close();
  });
});

describe('autostart', () => {
  it('install and remove are idempotent', () => {
    const dir = tmpDir();
    const autostart = new PosixAutostart('linux', dir);
    expect(autostart.installed('ai.lifeos.app')).toBe(false);
    autostart.install('ai.lifeos.app', '/usr/bin/lifeos');
    autostart.install('ai.lifeos.app', '/usr/bin/lifeos');
    expect(autostart.installed('ai.lifeos.app')).toBe(true);
    autostart.remove('ai.lifeos.app');
    autostart.remove('ai.lifeos.app');
    expect(autostart.installed('ai.lifeos.app')).toBe(false);
  });
});

describe('notifications', () => {
  it('the payload carries no digit run that looks like an amount', () => {
    const payload = buildNotificationPayload({
      kind: 'watch-target-crossed',
      caseTitle: 'Washing machine WX-1000',
      watchLabel: 'Amazon.in price',
      amountMinor: 5499900,
      currency: 'INR',
    });
    expect(/\d/.test(payload.title)).toBe(false);
    expect(/\d/.test(payload.body)).toBe(false);
    expect(payload.title.length).toBeGreaterThan(0);
    expect(payload.body.toLowerCase()).not.toContain('5499900');
  });
});

describe('window security', () => {
  it('context isolation is on and node integration is off', () => {
    const prefs = windowOptions();
    expect(prefs.webPreferences.contextIsolation).toBe(true);
    expect(prefs.webPreferences.nodeIntegration).toBe(false);
    expect(prefs.webPreferences.sandbox).toBe(true);
  });
});

describe('IpcTransport', () => {
  it('sends method and params over the bridge and unwraps the result', async () => {
    const calls: Array<{ method: string; params: unknown }> = [];
    const bridge = {
      invoke: async (method: string, params: unknown) => {
        calls.push({ method, params });
        return { ok: true as const, value: { success: true, data: { cases: [] } } };
      },
    };
    const transport = new IpcTransport(bridge, 'vault_test');
    const result = await transport.request('GET', '/v1/cases');
    // The vault token travels with every call so the main process can scope
    // the request without the page holding anything secret.
    expect(calls).toEqual([{ method: 'GET /v1/cases', params: { vaultId: 'vault_test' } }]);
    expect(result.ok).toBe(true);
  });

  it('a bridge failure surfaces as an error, never a silent fallback', async () => {
    const bridge = {
      invoke: async () => ({ ok: false as const, error: 'MAIN_PROCESS_ERROR' as const }),
    };
    const transport = new IpcTransport(bridge);
    const result = await transport.request('POST', '/v1/cases', { title: 'x' });
    expect(result).toEqual({ ok: false, error: 'MAIN_PROCESS_ERROR' });
  });
});
