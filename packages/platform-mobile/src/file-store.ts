import type { FileStore, Result } from '@lifeos/contracts';
import { base64Decode, base64Encode, sha256Hex } from './binary.js';

export interface FilesystemLike {
  writeFile(options: { path: string; data: string | Blob; directory?: string; recursive?: boolean }): Promise<{ uri: string }>;
  readFile(options: { path: string; directory?: string }): Promise<{ data: string | Blob }>;
  deleteFile(options: { path: string; directory?: string }): Promise<void>;
  mkdir?(options: { path: string; directory?: string; recursive?: boolean }): Promise<void>;
  getUri?(options: { path: string; directory?: string }): Promise<{ uri: string }>;
}

const VAULT_ID = /^[A-Za-z0-9_-]{1,64}$/;
const DIGEST = /^[0-9a-f]{64}$/;

function missingFile(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /not found|does not exist|no such file|missing/i.test(message);
}

export class MobileFileStore implements FileStore {
  constructor(
    private readonly filesystem: FilesystemLike,
    private readonly directory = 'DATA',
  ) {}

  private path(vaultId: string, digest: string): string {
    if (!VAULT_ID.test(vaultId) || !DIGEST.test(digest)) throw new Error('invalid file-store path');
    return `lifeos-files/${vaultId}/${digest}`;
  }

  async put(vaultId: string, bytes: Uint8Array): Promise<{ digest: string }> {
    const digest = await sha256Hex(bytes);
    await this.filesystem.writeFile({
      path: this.path(vaultId, digest),
      directory: this.directory,
      data: base64Encode(bytes),
      recursive: true,
    });
    return { digest };
  }

  async get(vaultId: string, digest: string): Promise<Result<Uint8Array, 'NOT_FOUND'>> {
    try {
      const result = await this.filesystem.readFile({ path: this.path(vaultId, digest), directory: this.directory });
      if (typeof result.data !== 'string') return { ok: false, error: 'NOT_FOUND' };
      return { ok: true, value: base64Decode(result.data) };
    } catch (error) {
      if (missingFile(error)) return { ok: false, error: 'NOT_FOUND' };
      throw error;
    }
  }

  async delete(vaultId: string, digest: string): Promise<void> {
    try {
      await this.filesystem.deleteFile({ path: this.path(vaultId, digest), directory: this.directory });
    } catch (error) {
      if (!missingFile(error)) throw error;
    }
  }
}
