// Panic lock, encrypted backup and restore (plan §29, §30; TDD §10).
import type { Result } from '@lifeos/contracts';

// Backup format v1: the key is never inside the file. AES-256-GCM, Web Crypto.
export const BACKUP_FORMAT = 'lifeos-backup';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  vaultId: string;
  createdAt: string;
  salt: string;
  iv: string;
  ciphertext: string;
}

function toB64(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromB64(text: string): Uint8Array {
  const bin = atob(text);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

type AesKey = Parameters<typeof crypto.subtle.encrypt>[1];

async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<AesKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase) as Uint8Array<ArrayBuffer>, 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 210_000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function exportBackup(vaultId: string, records: readonly unknown[], passphrase: string, nowIso: string): Promise<Result<BackupFile, 'EMPTY_PASSPHRASE'>> {
  if (passphrase.length === 0) return { ok: false, error: 'EMPTY_PASSPHRASE' };
  const salt = crypto.getRandomValues(new Uint8Array(16)) as Uint8Array<ArrayBuffer>;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify({ vaultId, records })) as Uint8Array<ArrayBuffer>;
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  return {
    ok: true,
    value: {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      vaultId,
      createdAt: nowIso,
      salt: toB64(salt),
      iv: toB64(iv),
      ciphertext: toB64(new Uint8Array(ciphertext)),
    },
  };
}

// A backup without its key cannot be read.
export async function importBackup(file: BackupFile, passphrase: string): Promise<Result<{ vaultId: string; records: unknown[] }, 'WRONG_KEY' | 'BAD_FORMAT'>> {
  if (file.format !== BACKUP_FORMAT || file.version !== BACKUP_VERSION) return { ok: false, error: 'BAD_FORMAT' };
  const key = await deriveKey(passphrase, fromB64(file.salt) as Uint8Array<ArrayBuffer>);
  try {
    const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(file.iv) as Uint8Array<ArrayBuffer> }, key, fromB64(file.ciphertext) as Uint8Array<ArrayBuffer>);
    const parsed = JSON.parse(new TextDecoder().decode(plaintext)) as { vaultId: string; records: unknown[] };
    return { ok: true, value: parsed };
  } catch {
    return { ok: false, error: 'WRONG_KEY' };
  }
}

// Panic lock: new grants, outside operations and learning stop. In-flight
// operations are journaled for later reconciliation.
export interface PanicLockState {
  lockedAt: string;
  inFlightJournaled: readonly string[];
}

export function engageLock(nowIso: string, inFlightOperationIds: readonly string[]): PanicLockState {
  return { lockedAt: nowIso, inFlightJournaled: [...inFlightOperationIds] };
}

export function lockBlocks(lock: PanicLockState | null, operation: 'new_grant' | 'outside_operation' | 'learning' | 'read'): boolean {
  if (lock === null) return false;
  if (operation === 'read') return false;
  return true;
}
