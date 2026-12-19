import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

// KeyProvider + SecretStore on the operating system's key store.
// No Electron import here, so apps/service can use the same code.
// On Linux without a secret service the caller must ask for a passphrase:
// a key is never stored in plain text.

export interface SecretStore {
  get(service: string, account: string): string | null;
  set(service: string, account: string, secret: string): void;
  delete(service: string, account: string): void;
}

export type SecretServiceAvailability = 'available' | 'missing';

const KEYCHAIN_SERVICE = 'ai.lifeos.app';

export class MacOsKeychainStore implements SecretStore {
  get(service: string, account: string): string | null {
    try {
      const out = execFileSync('security', ['find-generic-password', '-s', `${KEYCHAIN_SERVICE}.${service}`, '-a', account, '-w'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      return out.trimEnd();
    } catch {
      return null;
    }
  }

  set(service: string, account: string, secret: string): void {
    execFileSync(
      'security',
      ['add-generic-password', '-U', '-s', `${KEYCHAIN_SERVICE}.${service}`, '-a', account, '-w', secret],
      { stdio: ['ignore', 'ignore', 'ignore'] },
    );
  }

  delete(service: string, account: string): void {
    try {
      execFileSync('security', ['delete-generic-password', '-s', `${KEYCHAIN_SERVICE}.${service}`, '-a', account], {
        stdio: ['ignore', 'ignore', 'ignore'],
      });
    } catch {
      // Already absent: delete is idempotent.
    }
  }
}

// Linux: libsecret via the secret service. When nothing answers, report
// 'missing' so the app asks the owner for a passphrase instead of writing
// the key anywhere readable.
export function detectSecretService(platform: string): SecretServiceAvailability {
  if (platform === 'darwin' || platform === 'win32') return 'available';
  if (platform !== 'linux') return 'missing';
  try {
    execFileSync('busctl', ['--user', 'call', 'org.freedesktop.secrets', '/org/freedesktop/secrets', 'org.freedesktop.Secret.Service', 'OpenSession', 'soss', 'plain', '', ''], {
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return 'available';
  } catch {
    return 'missing';
  }
}

export function secretStoreFor(platform: string): SecretStore | null {
  if (platform === 'darwin') return new MacOsKeychainStore();
  return null;
}

// The vault/database key is generated once and lives only in the key store.
export class KeyProvider {
  private readonly store: SecretStore;

  constructor(store: SecretStore) {
    this.store = store;
  }

  getOrCreateVaultKey(): string {
    const existing = this.store.get('vault', 'database');
    if (existing !== null && existing.length > 0) return existing;
    const key = randomBytes(32).toString('hex');
    this.store.set('vault', 'database', key);
    return key;
  }
}
