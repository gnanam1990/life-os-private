import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

function keyFile(dataDir, vaultId) {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(vaultId)) throw new Error('invalid vault id');
  return join(dataDir, `vault-${vaultId}.key`);
}

function sameKey(left, right) {
  return left.length === right.length && left.every((byte, index) => byte === right[index]);
}

// Matches the development service host: vault keys are mode-0600 files in the
// data directory. The desktop host keeps them in the operating-system key
// store; this review exercises the storage and service path, not the shell.
export function makeServiceKeyProvider(dataDir) {
  const keys = new Map();
  return {
    async getVaultKey(vaultId) {
      const existing = keys.get(vaultId);
      if (existing !== undefined) return { ok: true, value: new Uint8Array(existing) };
      try {
        const raw = await readFile(keyFile(dataDir, vaultId));
        if (raw.length !== 32) return { ok: false, error: 'NOT_FOUND' };
        const key = new Uint8Array(raw);
        keys.set(vaultId, key);
        return { ok: true, value: new Uint8Array(key) };
      } catch {
        return { ok: false, error: 'NOT_FOUND' };
      }
    },
    async createVaultKey(vaultId) {
      const key = new Uint8Array(randomBytes(32));
      await mkdir(dataDir, { recursive: true, mode: 0o700 });
      await writeFile(keyFile(dataDir, vaultId), key, { mode: 0o600 });
      keys.set(vaultId, key);
      return new Uint8Array(key);
    },
    async deleteVaultKey(vaultId) {
      keys.delete(vaultId);
      await rm(keyFile(dataDir, vaultId), { force: true });
    },
    async importVaultKey(vaultId, key) {
      const cached = keys.get(vaultId);
      if (cached !== undefined && !sameKey(cached, key)) {
        throw new Error('vault already initialized with a different key');
      }
      await mkdir(dataDir, { recursive: true, mode: 0o700 });
      await writeFile(keyFile(dataDir, vaultId), key, { mode: 0o600 });
      keys.set(vaultId, new Uint8Array(key));
    },
  };
}
