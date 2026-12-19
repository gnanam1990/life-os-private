import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { EncryptedFileSecretStore, type StringCipher } from '../node/index.js';

const dirs: string[] = [];
function fileIn(): string {
  const dir = mkdtempSync(join(tmpdir(), 'lifeos-secrets-'));
  dirs.push(dir);
  return join(dir, 'secrets.json');
}

afterEach(() => {
  while (dirs.length > 0) rmSync(dirs.pop() ?? '', { recursive: true, force: true });
});

// A reversible stand-in for the operating system cipher (DPAPI on Windows): it changes every byte,
// so a plain value can never be found in the file by accident.
const cipher: StringCipher = {
  encrypt: (plain) => Buffer.from(Buffer.from(plain, 'utf8').map((b) => b ^ 0x5a)),
  decrypt: (data) => Buffer.from(data.map((b) => b ^ 0x5a)).toString('utf8'),
};

const KEY = `sk-proj-${'Ab9_-'.repeat(40)}`;

describe('EncryptedFileSecretStore', () => {
  it('round trips a secret and keeps only cipher text on disk', () => {
    const file = fileIn();
    const store = new EncryptedFileSecretStore(file, cipher);
    store.set('connection', 'OPENAI_API_KEY', KEY);
    expect(store.get('connection', 'OPENAI_API_KEY')).toBe(KEY);
    expect(readFileSync(file, 'utf8')).not.toContain(KEY);
    // A fresh instance reads what the first one wrote.
    expect(new EncryptedFileSecretStore(file, cipher).get('connection', 'OPENAI_API_KEY')).toBe(KEY);
  });

  it('keeps entries for different services and accounts apart', () => {
    const store = new EncryptedFileSecretStore(fileIn(), cipher);
    store.set('vault', 'vault_A', 'aa');
    store.set('connection', 'vault_A', 'bb');
    expect(store.get('vault', 'vault_A')).toBe('aa');
    expect(store.get('connection', 'vault_A')).toBe('bb');
    expect(store.get('vault', 'vault_B')).toBeNull();
  });

  it('replaces a value and deletes idempotently', () => {
    const store = new EncryptedFileSecretStore(fileIn(), cipher);
    store.set('connection', 'MONID_API_KEY', 'one');
    store.set('connection', 'MONID_API_KEY', 'two');
    expect(store.get('connection', 'MONID_API_KEY')).toBe('two');
    store.delete('connection', 'MONID_API_KEY');
    expect(store.get('connection', 'MONID_API_KEY')).toBeNull();
    expect(() => store.delete('connection', 'MONID_API_KEY')).not.toThrow();
  });

  it('reads a missing file as empty', () => {
    expect(new EncryptedFileSecretStore(fileIn(), cipher).get('vault', 'x')).toBeNull();
  });

  it('refuses to overwrite a file it cannot read, so a damaged store never loses its other keys silently', () => {
    const file = fileIn();
    writeFileSync(file, 'not json');
    const store = new EncryptedFileSecretStore(file, cipher);
    expect(store.get('vault', 'x')).toBeNull();
    expect(() => store.set('vault', 'x', 'v')).toThrow();
    expect(readFileSync(file, 'utf8')).toBe('not json');
  });

  it('treats a value the cipher cannot open as missing', () => {
    const file = fileIn();
    new EncryptedFileSecretStore(file, cipher).set('vault', 'x', 'v');
    const other: StringCipher = {
      encrypt: cipher.encrypt,
      decrypt: () => {
        throw new Error('wrong user');
      },
    };
    expect(new EncryptedFileSecretStore(file, other).get('vault', 'x')).toBeNull();
  });

  it('refuses an empty secret', () => {
    expect(() => new EncryptedFileSecretStore(fileIn(), cipher).set('vault', 'x', '')).toThrow();
  });
});
