import type { Result } from '@lifeos/contracts';

const IV_BYTES = 12;

function toBufferSource(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

type AesKey = Parameters<typeof crypto.subtle.encrypt>[1];

async function importKey(key: Uint8Array): Promise<AesKey> {
  return crypto.subtle.importKey('raw', toBufferSource(key), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptAesGcm(key: Uint8Array, plaintext: Uint8Array, additionalData?: Uint8Array): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const algorithm: { name: string; iv: ArrayBuffer; additionalData?: ArrayBuffer } = { name: 'AES-GCM', iv: toBufferSource(iv) };
  if (additionalData) algorithm.additionalData = toBufferSource(additionalData);
  const ciphertext = await crypto.subtle.encrypt(algorithm, await importKey(key), toBufferSource(plaintext));
  const out = new Uint8Array(IV_BYTES + ciphertext.byteLength);
  out.set(iv, 0);
  out.set(new Uint8Array(ciphertext), IV_BYTES);
  return out;
}

export async function decryptAesGcm(key: Uint8Array, blob: Uint8Array, additionalData?: Uint8Array): Promise<Result<Uint8Array, 'WRONG_KEY'>> {
  try {
    const iv = blob.slice(0, IV_BYTES);
    const ciphertext = blob.slice(IV_BYTES);
    const algorithm: { name: string; iv: ArrayBuffer; additionalData?: ArrayBuffer } = { name: 'AES-GCM', iv: toBufferSource(iv) };
    if (additionalData) algorithm.additionalData = toBufferSource(additionalData);
    const plain = await crypto.subtle.decrypt(algorithm, await importKey(key), toBufferSource(ciphertext));
    return { ok: true, value: new Uint8Array(plain) };
  } catch {
    return { ok: false, error: 'WRONG_KEY' };
  }
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', toBufferSource(bytes));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomKey(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(32));
}
