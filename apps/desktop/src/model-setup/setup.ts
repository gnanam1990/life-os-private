// Sets up the trained agent models in the owner's Ollama, one model at a time: download its two
// parts from the release (resuming a part that stopped), check each part and the joined file
// against the manifest, upload the joined file to Ollama as a blob, create the model with the
// chat template and parameters it was trained with, then delete the downloaded parts. Runs only
// when the owner clicks "Set up" (UIUX principle 8: nothing leaves the device unseen).

import { mkdir, rm, statfs } from 'node:fs/promises';
import { join } from 'node:path';
import { downloadPart, fileSize, hashFiles, ModelSetupError, type FetchLike } from './download.js';
import { MODEL_MANIFEST, downloadBytes, formatGigabytes, type ModelManifest, type TaskModel } from './manifest.js';
import { createModel, createRequest, hasBlob, listModels, missingModels, OLLAMA_URL, pushBlob } from './ollama.js';

/** Room kept free beyond the files themselves. */
const SPACE_MARGIN_BYTES = 500_000_000;

export type SetupStep = 'download' | 'verify' | 'register';

export interface SetupProgress {
  model: string;
  /** 1-based position of this model among those being set up, and how many there are. */
  index: number;
  count: number;
  step: SetupStep;
  /** Bytes done and total for this step of this model. */
  done: number;
  total: number;
}

/** One outside call the setup made: a GET of one part from the release. */
export interface DownloadLogEntry {
  at: string;
  url: string;
  bytes: number;
  status: 'ok' | 'failed';
}

export interface SetupStatus {
  /** False when Ollama is not installed or not running. */
  ollama: boolean;
  /** Agent models Ollama does not have yet. */
  missing: string[];
  /** Bytes to download for the missing models. */
  downloadBytes: number;
  /** Where the files come from, for the card. */
  source: string;
}

export interface SetupOptions {
  fetch: FetchLike;
  /** Folder for the downloaded parts until the model is created; deleted afterwards. */
  workDir: string;
  manifest?: ModelManifest;
  /** Release download URL; the manifest's by default. */
  baseUrl?: string;
  ollamaUrl?: string;
  /** Maps an agent model name to the Ollama name to create (a test prefix in the real-path proof). */
  rename?: (name: string) => string;
  freeBytes?: (dir: string) => Promise<number>;
  onProgress?: (progress: SetupProgress) => void;
  onDownload?: (entry: DownloadLogEntry) => void;
  signal?: AbortSignal;
  now?: () => Date;
}

async function defaultFreeBytes(dir: string): Promise<number> {
  const s = await statfs(dir);
  return s.bavail * s.bsize;
}

const same = (name: string): string => name;

export async function modelSetupStatus(fetchImpl: FetchLike, manifest: ModelManifest = MODEL_MANIFEST, ollamaUrl = OLLAMA_URL, rename = same): Promise<SetupStatus> {
  const source = new URL(manifest.releasePage).host + new URL(manifest.releasePage).pathname.split('/').slice(0, 3).join('/');
  const have = await listModels(fetchImpl, ollamaUrl);
  if (have === null) return { ollama: false, missing: [], downloadBytes: 0, source };
  const missing = missingModels(have, manifest.models.map((m) => rename(m.name)));
  const todo = manifest.models.filter((m) => missing.includes(rename(m.name)));
  return { ollama: true, missing, downloadBytes: downloadBytes(todo), source };
}

/** Sets up every agent model Ollama lacks. Resolves with the names it created. */
export async function setupModels(opts: SetupOptions): Promise<string[]> {
  const manifest = opts.manifest ?? MODEL_MANIFEST;
  const rename = opts.rename ?? same;
  const ollamaUrl = opts.ollamaUrl ?? OLLAMA_URL;
  const have = await listModels(opts.fetch, ollamaUrl);
  if (have === null) throw new ModelSetupError('OLLAMA_STOPPED', 'Ollama is not running.');
  const missing = missingModels(have, manifest.models.map((m) => rename(m.name)));
  const todo = manifest.models.filter((m) => missing.includes(rename(m.name)));
  await mkdir(opts.workDir, { recursive: true });
  const created: string[] = [];
  for (const [i, model] of todo.entries()) {
    await setupOne(model, rename(model.name), { index: i + 1, count: todo.length }, manifest, ollamaUrl, opts);
    created.push(rename(model.name));
  }
  await rm(opts.workDir, { recursive: true, force: true });
  return created;
}

async function setupOne(model: TaskModel, name: string, at: { index: number; count: number }, manifest: ModelManifest, ollamaUrl: string, opts: SetupOptions): Promise<void> {
  const paths = model.parts.map((p) => join(opts.workDir, p.name));
  const report = (step: SetupStep, done: number, total: number): void => opts.onProgress?.({ model: name, ...at, step, done, total });
  const blobThere = await hasBlob(opts.fetch, model.sha256, ollamaUrl);
  await checkSpace(model, paths, blobThere, opts);

  let before = 0;
  for (const [i, part] of model.parts.entries()) {
    const url = `${opts.baseUrl ?? manifest.baseUrl}/${part.name}`;
    const offset = before;
    try {
      await downloadPart(url, paths[i] as string, part, { fetch: opts.fetch, signal: opts.signal, onBytes: (b) => report('download', offset + b, model.size) });
      opts.onDownload?.({ at: (opts.now ?? (() => new Date()))().toISOString(), url, bytes: part.size, status: 'ok' });
    } catch (err) {
      opts.onDownload?.({ at: (opts.now ?? (() => new Date()))().toISOString(), url, bytes: await fileSize(paths[i] as string), status: 'failed' });
      throw err;
    }
    before += part.size;
  }

  report('verify', 0, model.size);
  if ((await hashFiles(paths, opts.signal)) !== model.sha256) {
    await Promise.all(paths.map((p) => rm(p, { force: true })));
    throw new ModelSetupError('CHECKSUM', `The joined ${model.file} did not match its checksum.`);
  }
  report('verify', model.size, model.size);

  if (!blobThere) {
    await pushBlob(opts.fetch, model.sha256, paths, { base: ollamaUrl, signal: opts.signal, onBytes: (b) => report('register', b, model.size) }).catch(async (err: unknown) => {
      // Ollama hashed the upload and it differs: the parts on disk changed since they were checked.
      if (err instanceof ModelSetupError && err.code === 'CHECKSUM') await Promise.all(paths.map((p) => rm(p, { force: true })));
      throw err;
    });
  }
  await createModel(opts.fetch, createRequest(name, model.file, model.sha256, manifest.template, manifest.parameters), ollamaUrl);
  report('register', model.size, model.size);
  await Promise.all(paths.map((p) => rm(p, { force: true })));
}

async function checkSpace(model: TaskModel, paths: readonly string[], blobThere: boolean, opts: SetupOptions): Promise<void> {
  let toDownload = 0;
  for (const [i, part] of model.parts.entries()) toDownload += Math.max(0, part.size - (await fileSize(paths[i] as string)));
  // Ollama copies the joined file into its own store; assume that store is on the same drive.
  const need = toDownload + (blobThere ? 0 : model.size) + SPACE_MARGIN_BYTES;
  const free = await (opts.freeBytes ?? defaultFreeBytes)(opts.workDir);
  if (free < need) {
    throw new ModelSetupError('NO_SPACE', `${model.name} needs about ${formatGigabytes(need)} free and the drive has ${formatGigabytes(free)}.`);
  }
}

/** The sentence the page shows for a failed setup. Finished parts are kept, so a retry resumes. */
export function plainError(err: unknown): string {
  if (!(err instanceof ModelSetupError)) return 'Setup stopped because of an unexpected error. Click Set up to try again; finished downloads are kept.';
  switch (err.code) {
    case 'NO_SPACE':
      return `Not enough free disk space: ${err.message.replace(/\.$/, '')}. Free some space and click Set up again; finished downloads are kept.`;
    case 'CHECKSUM':
      return `${err.message.replace(/\.$/, '')}, so it was deleted. Click Set up to download it again.`;
    case 'NETWORK':
      return `${err.message.replace(/\.$/, '')}. Check the internet connection and click Set up to carry on from where it stopped.`;
    case 'HTTP':
      return `${err.message.replace(/\.$/, '')}. Try again later.`;
    case 'OLLAMA_STOPPED':
      return 'Ollama stopped answering. Start Ollama and click Set up again; finished downloads are kept.';
    case 'OLLAMA_REFUSED':
      return `${err.message.replace(/\.$/, '')}. Updating Ollama may help.`;
    case 'CANCELLED':
      return 'Setup was stopped. Click Set up to carry on from where it stopped.';
  }
}
