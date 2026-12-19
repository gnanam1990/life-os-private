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
// Service and account names travel inside a `security -i` command line, so only plain names pass.
const KEYCHAIN_NAME = /^[A-Za-z0-9._-]{1,128}$/;

/** Runs `security` with these arguments and optional stdin; returns stdout and throws on a non-zero exit. */
export type SecurityRunner = (args: string[], input?: string) => string;

const runSecurity: SecurityRunner = (args, input) =>
  execFileSync('security', args, {
    encoding: 'utf8',
    ...(input !== undefined ? { input } : {}),
    stdio: [input !== undefined ? 'pipe' : 'ignore', 'pipe', 'ignore'],
  });

function keychainName(value: string): string {
  if (!KEYCHAIN_NAME.test(value)) throw new Error('keychain service or account name has characters outside [A-Za-z0-9._-]');
  return value;
}

export class MacOsKeychainStore implements SecretStore {
  private readonly run: SecurityRunner;

  constructor(run: SecurityRunner = runSecurity) {
    this.run = run;
  }

  get(service: string, account: string): string | null {
    try {
      return this.run(['find-generic-password', '-s', `${KEYCHAIN_SERVICE}.${service}`, '-a', account, '-w']).trimEnd();
    } catch {
      return null;
    }
  }

  // The secret never goes on the command line, where `ps` shows it to every local process.
  // `security -i` reads the command from stdin instead. The value is hex (-X), so no quoting
  // can break the command, and it is not cut to the 128 bytes the -w prompt accepts.
  set(service: string, account: string, secret: string): void {
    if (secret.length === 0) throw new Error('refusing to store an empty secret');
    const name = keychainName(`${KEYCHAIN_SERVICE}.${service}`);
    const hex = Buffer.from(secret, 'utf8').toString('hex');
    this.run(['-i'], `add-generic-password -U -s ${name} -a ${keychainName(account)} -X ${hex}\n`);
  }

  delete(service: string, account: string): void {
    try {
      this.run(['delete-generic-password', '-s', `${KEYCHAIN_SERVICE}.${service}`, '-a', account]);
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
