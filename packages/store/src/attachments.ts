import type { Db, Result } from '@lifeos/contracts';
import { decryptAesGcm, encryptAesGcm, randomKey, sha256Hex } from './crypto.js';

export interface StoredAttachment {
  id: string;
  digest: string;
  byteLength: number;
}

interface AttachmentRow {
  wrapped_key: Uint8Array;
  data: Uint8Array;
  digest: string;
}

async function ensureTable(db: Db): Promise<void> {
  await db.execute(
    'CREATE TABLE IF NOT EXISTS attachments (id TEXT PRIMARY KEY, digest TEXT NOT NULL, byte_length INTEGER NOT NULL, wrapped_key BLOB NOT NULL, data BLOB NOT NULL)',
  );
}

export async function storeAttachment(
  db: Db,
  vaultKey: Uint8Array,
  id: string,
  bytes: Uint8Array,
): Promise<StoredAttachment> {
  await ensureTable(db);
  const attachmentKey = randomKey();
  const encrypted = await encryptAesGcm(attachmentKey, bytes);
  const wrappedKey = await encryptAesGcm(vaultKey, attachmentKey);
  const digest = await sha256Hex(bytes);
  await db.execute(
    'INSERT INTO attachments (id, digest, byte_length, wrapped_key, data) VALUES (?, ?, ?, ?, ?)',
    [id, digest, bytes.byteLength, wrappedKey, encrypted],
  );
  return { id, digest, byteLength: bytes.byteLength };
}

export async function readAttachment(
  db: Db,
  vaultKey: Uint8Array,
  id: string,
): Promise<Result<Uint8Array, 'NOT_FOUND' | 'WRONG_KEY'>> {
  await ensureTable(db);
  const rows = await db.query<AttachmentRow>('SELECT wrapped_key, data, digest FROM attachments WHERE id = ?', [id]);
  const row = rows[0];
  if (!row) return { ok: false, error: 'NOT_FOUND' };
  const keyResult = await decryptAesGcm(vaultKey, row.wrapped_key);
  if (!keyResult.ok) return { ok: false, error: 'WRONG_KEY' };
  const plain = await decryptAesGcm(keyResult.value, row.data);
  if (!plain.ok) return { ok: false, error: 'WRONG_KEY' };
  if ((await sha256Hex(plain.value)) !== row.digest) return { ok: false, error: 'WRONG_KEY' };
  return { ok: true, value: plain.value };
}
