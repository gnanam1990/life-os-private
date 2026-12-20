// Downloading one part of a model file: resumes with an HTTP Range request when an earlier
// download stopped part-way, and checks the finished part against its sha256 by streaming it
// through the hash (the file is never read into memory whole).

import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open, rm, stat } from 'node:fs/promises';
import type { ModelPart } from './manifest.js';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type SetupErrorCode = 'NO_SPACE' | 'CHECKSUM' | 'NETWORK' | 'HTTP' | 'OLLAMA_STOPPED' | 'OLLAMA_REFUSED' | 'CANCELLED';

/** A setup failure with a code the page turns into plain words. */
export class ModelSetupError extends Error {
  constructor(
    readonly code: SetupErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ModelSetupError';
  }
}

/** Size of a file in bytes, or 0 when it does not exist. */
export async function fileSize(path: string): Promise<number> {
  try {
    return (await stat(path)).size;
  } catch {
    return 0;
  }
}

/** sha256 of these files read one after the other, as if they were one file. */
export async function hashFiles(paths: readonly string[], signal?: AbortSignal): Promise<string> {
  const hash = createHash('sha256');
  for (const path of paths) {
    for await (const chunk of createReadStream(path, signal !== undefined ? { signal } : {})) hash.update(chunk as Buffer);
  }
  return hash.digest('hex');
}

const isCode = (err: unknown, code: string): boolean => (err as { code?: unknown } | null)?.code === code;

function cancelled(signal: AbortSignal | undefined, err?: unknown): boolean {
  return signal?.aborted === true || isCode(err, 'ABORT_ERR') || (err as { name?: unknown } | null)?.name === 'AbortError';
}

export interface DownloadOptions {
  fetch: FetchLike;
  signal?: AbortSignal | undefined;
  /** Bytes of this part on disk so far, called as the download goes. */
  onBytes?: ((bytes: number) => void) | undefined;
}

/** First byte of a `Content-Range: bytes 100-199/200` header, or null. */
function rangeStart(header: string | null): number | null {
  const match = header === null ? null : /^bytes (\d+)-/.exec(header);
  return match === null ? null : Number(match[1]);
}

async function request(url: string, from: number, opts: DownloadOptions): Promise<Response> {
  const init: RequestInit = { redirect: 'follow' };
  if (from > 0) init.headers = { Range: `bytes=${from}-` };
  if (opts.signal !== undefined) init.signal = opts.signal;
  try {
    return await opts.fetch(url, init);
  } catch (err) {
    if (cancelled(opts.signal, err)) throw new ModelSetupError('CANCELLED', 'Setup was cancelled.');
    throw new ModelSetupError('NETWORK', `Could not reach ${new URL(url).host}.`);
  }
}

/**
 * Brings `dest` to the complete, verified part. A part already complete is only checked; a part
 * that stopped part-way continues from where it stopped. A part that fails its checksum is
 * deleted, so the next attempt starts it again.
 */
export async function downloadPart(url: string, dest: string, part: ModelPart, opts: DownloadOptions): Promise<void> {
  const fetched = await fetchRest(url, dest, part, opts);
  if (await verified(dest, part, opts.signal)) return;
  // A part left complete by an earlier run that no longer matches: fetch it once more.
  if (!fetched && (await fetchRest(url, dest, part, opts)) && (await verified(dest, part, opts.signal))) return;
  throw new ModelSetupError('CHECKSUM', `${part.name} did not match its checksum.`);
}

/** True when `dest` is the whole part with the right sha256; a wrong file is deleted. */
async function verified(dest: string, part: ModelPart, signal: AbortSignal | undefined): Promise<boolean> {
  const size = await fileSize(dest);
  if (size !== part.size) throw new ModelSetupError('NETWORK', `The download of ${part.name} stopped at ${size} of ${part.size} bytes.`);
  if ((await hashFiles([dest], signal)) === part.sha256) return true;
  await rm(dest, { force: true });
  return false;
}

/** Downloads whatever of the part is not on disk yet. Returns false when nothing was missing. */
async function fetchRest(url: string, dest: string, part: ModelPart, opts: DownloadOptions): Promise<boolean> {
  let have = await fileSize(dest);
  if (have > part.size) {
    await rm(dest, { force: true });
    have = 0;
  }
  opts.onBytes?.(have);
  if (have === part.size) return false;
  let res = await request(url, have, opts);
  if (res.status === 416) {
    // The server says the range is past the end: what is on disk cannot be trusted.
    await res.body?.cancel();
    await rm(dest, { force: true });
    have = 0;
    res = await request(url, 0, opts);
  }
  if (res.status === 206 && rangeStart(res.headers.get('content-range')) !== have) {
    await res.body?.cancel();
    throw new ModelSetupError('HTTP', `${new URL(url).host} answered with the wrong part of ${part.name}.`);
  }
  if (res.status === 200) have = 0; // the server ignored the range: start the part again
  else if (res.status !== 206) {
    await res.body?.cancel();
    throw new ModelSetupError('HTTP', `${new URL(url).host} answered HTTP ${res.status} for ${part.name}.`);
  }
  if (res.body === null) throw new ModelSetupError('NETWORK', `${part.name} arrived empty.`);
  // Each chunk is written before the next is read, so whatever arrived before a drop is on disk.
  let written = have;
  const file = await open(dest, have > 0 ? 'a' : 'w');
  try {
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      await file.write(chunk);
      written += chunk.length;
      opts.onBytes?.(written);
    }
  } catch (err) {
    if (isCode(err, 'ENOSPC')) throw new ModelSetupError('NO_SPACE', 'The disk is full.');
    if (cancelled(opts.signal, err)) throw new ModelSetupError('CANCELLED', 'Setup was cancelled.');
    throw new ModelSetupError('NETWORK', `The download of ${part.name} stopped.`);
  } finally {
    await file.close();
  }
  return true;
}
