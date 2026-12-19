import { describe, expect, it, vi } from 'vitest';
import { MobileKeyProvider, MobileSecretStore, type SecureStorageLike } from '../secure-storage.js';

class MemorySecureStorage implements SecureStorageLike {
  readonly calls: string[] = [];
  private readonly entries = new Map<string, string>();

  async get(options: { key: string }): Promise<{ value: string }> {
    this.calls.push(`get:${options.key}`);
    const value = this.entries.get(options.key);
    if (value === undefined) throw new Error('Item with given key does not exist');
    return { value };
  }

  async set(options: { key: string; value: string }): Promise<{ value: boolean }> {
    this.calls.push(`set:${options.key}`);
    this.entries.set(options.key, options.value);
    return { value: true };
  }

  async remove(options: { key: string }): Promise<{ value: boolean }> {
    this.calls.push(`remove:${options.key}`);
    this.entries.delete(options.key);
    return { value: true };
  }

  async clear(): Promise<{ value: boolean }> {
    this.entries.clear();
    return { value: true };
  }

  async keys(): Promise<{ value: string[] }> {
    return { value: [...this.entries.keys()] };
  }

  async getPlatform(): Promise<{ value: string }> {
    return { value: 'android' };
  }
}

function installLocalStorageProbe() {
  const backing = new Map<string, string>();
  const writes: string[] = [];
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => backing.get(key) ?? null,
    setItem: (key: string, value: string) => {
      writes.push(key);
      backing.set(key, value);
    },
    removeItem: (key: string) => backing.delete(key),
  });
  return { backing, writes };
}

describe('mobile secure storage', () => {
  it('stores connection keys only through the native secure-storage plugin', async () => {
    const probe = installLocalStorageProbe();
    const plugin = new MemorySecureStorage();
    const secrets = new MobileSecretStore(plugin, () => true);
    await secrets.set('MONID_API_KEY', 'owner-typed-key');
    expect(await secrets.has('MONID_API_KEY')).toBe(true);
    expect(await secrets.get('MONID_API_KEY')).toBe('owner-typed-key');
    expect(probe.writes).toEqual([]);
    expect(probe.backing.size).toBe(0);
    await secrets.delete('MONID_API_KEY');
    expect(await secrets.has('MONID_API_KEY')).toBe(false);
  });

  it('refuses the plugin web fallback instead of putting a key into web storage', async () => {
    const probe = installLocalStorageProbe();
    const plugin = new MemorySecureStorage();
    const secrets = new MobileSecretStore(plugin, () => false);
    await expect(secrets.set('OPENAI_API_KEY', 'owner-typed-key')).rejects.toThrow('native secure storage');
    expect(plugin.calls).toEqual([]);
    expect(probe.writes).toEqual([]);
  });

  it('round trips vault keys through the Keychain or Keystore and never exposes them as text storage keys', async () => {
    const probe = installLocalStorageProbe();
    const plugin = new MemorySecureStorage();
    const provider = new MobileKeyProvider(plugin, () => true);
    const vaultId = `vault_${'0'.repeat(25)}A`;
    expect((await provider.getVaultKey(vaultId)).ok).toBe(false);
    const created = await provider.createVaultKey(vaultId);
    expect(created).toHaveLength(32);
    const found = await provider.getVaultKey(vaultId);
    expect(found).toEqual({ ok: true, value: created });
    expect(probe.writes).toEqual([]);
    await provider.deleteVaultKey(vaultId);
    expect((await provider.getVaultKey(vaultId)).ok).toBe(false);
  });

  it('imports a recovery key onto a fresh install and rejects replacing a different key', async () => {
    const plugin = new MemorySecureStorage();
    const provider = new MobileKeyProvider(plugin, () => true);
    const vaultId = `vault_${'0'.repeat(25)}B`;
    const key = crypto.getRandomValues(new Uint8Array(32));
    await provider.importVaultKey?.(vaultId, key);
    expect(await provider.getVaultKey(vaultId)).toEqual({ ok: true, value: key });
    await expect(provider.importVaultKey?.(vaultId, crypto.getRandomValues(new Uint8Array(32)))).rejects.toThrow('different key');
  });
});

// The patched Android plugin (patches/capacitor-secure-storage-plugin@0.15.0.patch)
// rejects every call when the Keystore cannot start, instead of falling back to
// plain SharedPreferences. The adapters must then fail closed.
class KeystoreUnavailableStorage extends MemorySecureStorage {
  private fail(): never {
    throw new Error('Android Keystore is unavailable; secure storage is locked');
  }
  override async get(): Promise<{ value: string }> {
    return this.fail();
  }
  override async set(): Promise<{ value: boolean }> {
    return this.fail();
  }
}

describe('Keystore unavailable', () => {
  it('reports the vault key as locked and refuses to create or store keys', async () => {
    const storage = new KeystoreUnavailableStorage();
    const keys = new MobileKeyProvider(storage, () => true);
    expect(await keys.getVaultKey('vault_1')).toEqual({ ok: false, error: 'LOCKED' });
    await expect(keys.createVaultKey('vault_1')).rejects.toThrow(/Keystore is unavailable/);
    const secrets = new MobileSecretStore(storage, () => true);
    await expect(secrets.set('MONID_API_KEY', 'typed-by-owner')).rejects.toThrow(/Keystore is unavailable/);
    await expect(secrets.get('MONID_API_KEY')).rejects.toThrow(/Keystore is unavailable/);
  });
});
