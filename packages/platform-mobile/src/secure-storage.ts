import type { KeyProvider, Result, SecretName, SecretStore } from '@lifeos/contracts';
import { hexDecode, hexEncode } from './binary.js';

export interface SecureStorageLike {
  get(options: { key: string }): Promise<{ value: string }>;
  set(options: { key: string; value: string }): Promise<{ value: boolean }>;
  remove(options: { key: string }): Promise<{ value: boolean }>;
  clear(): Promise<{ value: boolean }>;
  keys(): Promise<{ value: string[] }>;
  getPlatform(): Promise<{ value: string }>;
}

export type NativePlatformProbe = () => boolean;

const VAULT_ID = /^[A-Za-z0-9_-]{1,64}$/;

function missingKeyError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /does not exist|not found|no item|missing/i.test(message);
}

function lockedKeyError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /locked|authentication|biometric|user cancel/i.test(message);
}

function assertNative(isNative: NativePlatformProbe): void {
  if (!isNative()) {
    // The plugin's web fallback uses localStorage. Life OS never lets a key
    // reach web storage, so the secure store exists only in the native shell.
    throw new Error('native secure storage is required');
  }
}

class MobileSecureBackend {
  constructor(
    protected readonly plugin: SecureStorageLike,
    protected readonly isNative: NativePlatformProbe,
  ) {}

  protected key(kind: string, name: string): string {
    return `lifeos.${kind}.${name}`;
  }

  async read(kind: string, name: string): Promise<string | null> {
    if (!this.isNative()) return null;
    try {
      return (await this.plugin.get({ key: this.key(kind, name) })).value;
    } catch (error) {
      if (missingKeyError(error)) return null;
      throw error;
    }
  }

  async write(kind: string, name: string, value: string): Promise<void> {
    assertNative(this.isNative);
    await this.plugin.set({ key: this.key(kind, name), value });
  }

  async remove(kind: string, name: string): Promise<void> {
    if (!this.isNative()) return;
    try {
      await this.plugin.remove({ key: this.key(kind, name) });
    } catch (error) {
      if (!missingKeyError(error)) throw error;
    }
  }
}

export class MobileSecretStore extends MobileSecureBackend implements SecretStore {
  async has(name: SecretName): Promise<boolean> {
    return (await this.read('connection', name)) !== null;
  }

  async get(name: SecretName): Promise<string | null> {
    return this.read('connection', name);
  }

  async set(name: SecretName, value: string): Promise<void> {
    await this.write('connection', name, value);
  }

  async delete(name: SecretName): Promise<void> {
    await this.remove('connection', name);
  }
}

export class MobileKeyProvider extends MobileSecureBackend implements KeyProvider {
  async getVaultKey(vaultId: string): Promise<Result<Uint8Array, 'NOT_FOUND' | 'LOCKED'>> {
    if (!VAULT_ID.test(vaultId)) return { ok: false, error: 'NOT_FOUND' };
    if (!this.isNative()) return { ok: false, error: 'LOCKED' };
    try {
      const hex = (await this.plugin.get({ key: this.key('vault', vaultId) })).value;
      const key = hexDecode(hex);
      if (key === null || key.length !== 32) return { ok: false, error: 'NOT_FOUND' };
      return { ok: true, value: key };
    } catch (error) {
      if (lockedKeyError(error)) return { ok: false, error: 'LOCKED' };
      if (missingKeyError(error)) return { ok: false, error: 'NOT_FOUND' };
      return { ok: false, error: 'LOCKED' };
    }
  }

  async createVaultKey(vaultId: string): Promise<Uint8Array> {
    if (!VAULT_ID.test(vaultId)) throw new Error('invalid vault id');
    assertNative(this.isNative);
    const existing = await this.getVaultKey(vaultId);
    if (existing.ok) return existing.value;
    const key = crypto.getRandomValues(new Uint8Array(32));
    await this.plugin.set({ key: this.key('vault', vaultId), value: hexEncode(key) });
    return key;
  }

  async deleteVaultKey(vaultId: string): Promise<void> {
    await this.remove('vault', vaultId);
  }

  async importVaultKey(vaultId: string, key: Uint8Array): Promise<void> {
    if (!VAULT_ID.test(vaultId) || key.length !== 32) throw new Error('invalid vault key import');
    assertNative(this.isNative);
    const existing = await this.getVaultKey(vaultId);
    if (existing.ok && !existing.value.every((byte, index) => byte === key[index])) {
      throw new Error('vault already initialized with a different key');
    }
    await this.plugin.set({ key: this.key('vault', vaultId), value: hexEncode(key) });
  }
}
