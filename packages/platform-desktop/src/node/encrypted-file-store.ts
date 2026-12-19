import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import type { SecretStore } from './secret-store.js';

// SecretStore for hosts whose key store is a cipher, not a keychain: Windows
// (DPAPI through Electron's safeStorage) and Linux with a secret service.
// Each value is encrypted by the operating system for this user and the file
// holds only base64 cipher text. No Electron import here: the desktop main
// process passes the cipher in.

/** Encrypts for the signed-in operating-system user. Electron's safeStorage fits this shape. */
export interface StringCipher {
  encrypt(plain: string): Buffer;
  decrypt(data: Buffer): string;
}

type Entries = Record<string, string>;

export class EncryptedFileSecretStore implements SecretStore {
  constructor(
    private readonly file: string,
    private readonly cipher: StringCipher,
  ) {}

  get(service: string, account: string): string | null {
    const entries = this.read();
    const stored = entries?.[entryKey(service, account)];
    if (stored === undefined) return null;
    try {
      return this.cipher.decrypt(Buffer.from(stored, 'base64'));
    } catch {
      // Encrypted for another user or machine: the value cannot be used here.
      return null;
    }
  }

  set(service: string, account: string, secret: string): void {
    if (secret.length === 0) throw new Error('refusing to store an empty secret');
    const entries = this.readForWrite();
    this.write({ ...entries, [entryKey(service, account)]: this.cipher.encrypt(secret).toString('base64') });
  }

  delete(service: string, account: string): void {
    const entries = this.read();
    const key = entryKey(service, account);
    if (entries === null || !(key in entries)) return;
    const { [key]: _removed, ...rest } = entries;
    this.write(rest);
  }

  /** The stored entries, or null when the file is missing or unreadable. */
  private read(): Entries | null {
    if (!existsSync(this.file)) return null;
    try {
      return parseEntries(readFileSync(this.file, 'utf8'));
    } catch {
      return null;
    }
  }

  // A file that exists but cannot be parsed still holds the other vault keys: never overwrite it.
  private readForWrite(): Entries {
    if (!existsSync(this.file)) return {};
    const entries = parseEntries(readFileSync(this.file, 'utf8'));
    if (entries === null) throw new Error('secret store file is damaged; refusing to overwrite it');
    return entries;
  }

  // Write beside the file and rename, so a crash never leaves half a file.
  private write(entries: Entries): void {
    const temp = `${this.file}.tmp`;
    writeFileSync(temp, JSON.stringify(entries), { mode: 0o600 });
    renameSync(temp, this.file);
  }
}

function entryKey(service: string, account: string): string {
  return `${service}/${account}`;
}

function parseEntries(text: string): Entries | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const entries: Entries = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string') entries[key] = value;
    }
    return entries;
  } catch {
    return null;
  }
}
