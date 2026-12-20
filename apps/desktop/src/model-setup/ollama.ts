// The calls the model setup makes to Ollama on this device (docs/api.md of Ollama 0.40.16):
// GET /api/tags to see which models exist, HEAD and POST /api/blobs/sha256:<digest> to upload
// the joined GGUF file, and POST /api/create with the `files` map, the chat template and the
// parameters of tools/local-model/ollama/task/qwen35.Modelfile.in.

import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import { ModelSetupError, type FetchLike } from './download.js';

export const OLLAMA_URL = 'http://127.0.0.1:11434';
const TAGS_TIMEOUT_MS = 2000;

/** Ollama names without the default ":latest" tag, so "lifeos-read:latest" counts as "lifeos-read". */
const bare = (name: string): string => name.replace(/:latest$/, '');

async function call(fetchImpl: FetchLike, url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetchImpl(url, init);
  } catch (err) {
    if ((err as { name?: unknown } | null)?.name === 'AbortError' && init.signal?.aborted === true) {
      throw new ModelSetupError('CANCELLED', 'Setup was cancelled.');
    }
    throw new ModelSetupError('OLLAMA_STOPPED', 'Ollama stopped answering.');
  }
}

/** The model names Ollama has, or null when Ollama does not answer. */
export async function listModels(fetchImpl: FetchLike, base = OLLAMA_URL): Promise<string[] | null> {
  try {
    const res = await fetchImpl(`${base}/api/tags`, { signal: AbortSignal.timeout(TAGS_TIMEOUT_MS) });
    if (!res.ok) return null;
    const body = (await res.json()) as { models?: { name?: unknown }[] };
    return (body.models ?? []).flatMap((m) => (typeof m.name === 'string' ? [bare(m.name)] : []));
  } catch {
    return null;
  }
}

/** Which of `wanted` Ollama does not have yet. */
export function missingModels(have: readonly string[], wanted: readonly string[]): string[] {
  const present = new Set(have.map(bare));
  return wanted.filter((name) => !present.has(bare(name)));
}

export async function hasBlob(fetchImpl: FetchLike, digest: string, base = OLLAMA_URL): Promise<boolean> {
  const res = await call(fetchImpl, `${base}/api/blobs/sha256:${digest}`, { method: 'HEAD' });
  return res.status === 200;
}

/** The parts read one after another: the joined file, streamed, never written to disk. */
export function joinedStream(paths: readonly string[], onBytes?: (bytes: number) => void): Readable {
  async function* chunks(): AsyncGenerator<Buffer> {
    let sent = 0;
    for (const path of paths) {
      for await (const chunk of createReadStream(path)) {
        sent += (chunk as Buffer).length;
        onBytes?.(sent);
        yield chunk as Buffer;
      }
    }
  }
  return Readable.from(chunks());
}

/** Uploads the joined parts as one blob. Ollama checks the digest itself and answers 400 if it differs. */
export async function pushBlob(
  fetchImpl: FetchLike,
  digest: string,
  paths: readonly string[],
  opts: { base?: string; onBytes?: (bytes: number) => void; signal?: AbortSignal | undefined } = {},
): Promise<void> {
  const init: RequestInit & { duplex: 'half' } = {
    method: 'POST',
    body: Readable.toWeb(joinedStream(paths, opts.onBytes)) as ReadableStream<Uint8Array>,
    duplex: 'half',
  };
  if (opts.signal !== undefined) init.signal = opts.signal;
  const res = await call(fetchImpl, `${opts.base ?? OLLAMA_URL}/api/blobs/sha256:${digest}`, init);
  if (res.status === 400) throw new ModelSetupError('CHECKSUM', 'Ollama found that the joined file does not match its checksum.');
  if (res.status !== 201 && res.status !== 200) throw new ModelSetupError('OLLAMA_REFUSED', `Ollama refused the model file (HTTP ${res.status}).`);
}

export interface CreateRequest {
  model: string;
  files: Record<string, string>;
  template: string;
  parameters: Readonly<Record<string, unknown>>;
  stream: false;
}

/** The /api/create body for a model made from one GGUF blob. */
export function createRequest(model: string, file: string, digest: string, template: string, parameters: Readonly<Record<string, unknown>>): CreateRequest {
  return { model, files: { [file]: `sha256:${digest}` }, template, parameters, stream: false };
}

export async function createModel(fetchImpl: FetchLike, request: CreateRequest, base = OLLAMA_URL): Promise<void> {
  const res = await call(fetchImpl, `${base}/api/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  const body = (await res.json().catch(() => ({}))) as { status?: unknown; error?: unknown };
  if (!res.ok || body.status !== 'success') {
    const why = typeof body.error === 'string' ? `: ${body.error}` : '';
    throw new ModelSetupError('OLLAMA_REFUSED', `Ollama could not create ${request.model}${why}.`);
  }
}
