import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { downloadPart, ModelSetupError, type FetchLike } from '../model-setup/download.js';
import { MODEL_MANIFEST, parseManifest, type ModelManifest } from '../model-setup/manifest.js';
import { createRequest, missingModels } from '../model-setup/ollama.js';
import { modelSetupController } from '../model-setup/controller.js';
import { modelSetupStatus, plainError, setupModels, type DownloadLogEntry, type SetupProgress } from '../model-setup/setup.js';

// A fresh desktop install has Ollama but none of the three trained models, and the owner should
// not have to run a script: one click downloads the split GGUF files from the release, checks
// them, and creates each model through Ollama's HTTP API. These tests drive that logic with a
// fake fetch standing in for github.com and Ollama.

const sha = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex');
const bytes = (n: number, seed: number): Buffer => Buffer.from(Array.from({ length: n }, (_, i) => (i * 31 + seed) % 251));

const RELEASE = 'https://github.com/owner/repo/releases/download/models-v1';
const OLLAMA = 'http://127.0.0.1:11434';
const TEMPLATE = '{{ .Prompt }}';
const PARAMS = { stop: ['<|im_end|>'], num_ctx: 8192, temperature: 0 };

interface FakeModel {
  name: string;
  file: string;
  whole: Buffer;
  parts: Buffer[];
}

function fakeModel(name: string, seed: number, partSize = 1000): FakeModel {
  const parts = [bytes(partSize, seed), bytes(partSize, seed + 7)];
  return { name, file: `${name}.gguf`, whole: Buffer.concat(parts), parts };
}

function manifestFor(models: FakeModel[]): ModelManifest {
  return parseManifest({
    release: { page: 'https://github.com/owner/repo/releases/tag/models-v1', baseUrl: RELEASE },
    ollama: { template: TEMPLATE, parameters: PARAMS },
    models: Object.fromEntries(
      models.map((m) => [
        m.name,
        {
          file: m.file,
          sha256: sha(m.whole),
          size: m.whole.length,
          parts: m.parts.map((p, i) => ({ name: `${m.file}.part0${i}`, size: p.length, sha256: sha(p) })),
        },
      ]),
    ),
  });
}

/** github.com (release files, Range aware) and Ollama, in memory. */
class FakeNet {
  files = new Map<string, Buffer>();
  tags: string[] = [];
  blobs = new Map<string, Buffer>();
  creates: unknown[] = [];
  requests: { url: string; method: string; range: string | null }[] = [];
  ollamaUp = true;
  ignoreRange = false;
  /** Cut the next release response after this many bytes. */
  cutAfter: number | null = null;
  status: number | null = null;
  createError: string | null = null;

  serve(m: FakeModel): void {
    m.parts.forEach((p, i) => this.files.set(`${RELEASE}/${m.file}.part0${i}`, p));
  }

  fetch: FetchLike = async (url, init = {}) => {
    const method = init.method ?? 'GET';
    const range = new Headers(init.headers).get('range');
    this.requests.push({ url, method, range });
    if (url.startsWith(OLLAMA)) return this.ollama(url, method, init);
    if (this.status !== null) return new Response('nope', { status: this.status });
    const file = this.files.get(url);
    if (file === undefined) return new Response('not found', { status: 404 });
    const from = range !== null && !this.ignoreRange ? Number(/bytes=(\d+)-/.exec(range)?.[1]) : 0;
    const body = file.subarray(from);
    const headers: Record<string, string> = from > 0 ? { 'content-range': `bytes ${from}-${file.length - 1}/${file.length}` } : {};
    const cut = this.cutAfter;
    let sent = false;
    this.cutAfter = null;
    const stream =
      cut === null
        ? new Uint8Array(body)
        : new ReadableStream<Uint8Array>({
            // The first bytes arrive, then the connection drops.
            pull(controller) {
              if (sent) controller.error(new Error('connection reset'));
              else controller.enqueue(new Uint8Array(body.subarray(0, cut)));
              sent = true;
            },
          });
    return new Response(stream, { status: from > 0 ? 206 : 200, headers });
  };

  private async ollama(url: string, method: string, init: RequestInit): Promise<Response> {
    if (!this.ollamaUp) throw new TypeError('fetch failed');
    const path = url.slice(OLLAMA.length);
    if (path === '/api/tags') return Response.json({ models: this.tags.map((name) => ({ name: `${name}:latest` })) });
    const blob = /^\/api\/blobs\/sha256:([0-9a-f]{64})$/.exec(path);
    if (blob !== null && method === 'HEAD') return new Response(null, { status: this.blobs.has(blob[1] as string) ? 200 : 404 });
    if (blob !== null && method === 'POST') {
      const got = Buffer.from(await new Response(init.body as ReadableStream).arrayBuffer());
      if (sha(got) !== blob[1]) return new Response('digest mismatch', { status: 400 });
      this.blobs.set(blob[1] as string, got);
      return new Response(null, { status: 201 });
    }
    if (path === '/api/create' && method === 'POST') {
      const req = JSON.parse(String(init.body)) as { model: string };
      if (this.createError !== null) return Response.json({ error: this.createError }, { status: 500 });
      this.creates.push(req);
      this.tags.push(req.model);
      return Response.json({ status: 'success' });
    }
    return new Response('?', { status: 404 });
  }
}

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'lifeos-model-setup-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const part0 = (m: FakeModel) => ({ name: `${m.file}.part00`, size: m.parts[0]!.length, sha256: sha(m.parts[0]!) });
const url0 = (m: FakeModel) => `${RELEASE}/${m.file}.part00`;

describe('downloadPart', () => {
  it('downloads a part and checks its sha256', async () => {
    const m = fakeModel('lifeos-read', 1);
    const net = new FakeNet();
    net.serve(m);
    const dest = join(dir, 'p0');
    const seen: number[] = [];
    await downloadPart(url0(m), dest, part0(m), { fetch: net.fetch, onBytes: (b) => seen.push(b) });
    expect(readFileSync(dest).equals(m.parts[0]!)).toBe(true);
    expect(seen.at(-1)).toBe(1000);
  });

  it('resumes a part that stopped, asking only for the missing bytes with a Range header', async () => {
    const m = fakeModel('lifeos-read', 1);
    const net = new FakeNet();
    net.serve(m);
    const dest = join(dir, 'p0');
    writeFileSync(dest, m.parts[0]!.subarray(0, 400));
    await downloadPart(url0(m), dest, part0(m), { fetch: net.fetch });
    expect(net.requests[0]?.range).toBe('bytes=400-');
    expect(readFileSync(dest).equals(m.parts[0]!)).toBe(true);
  });

  it('keeps what arrived when the connection drops, and the next attempt carries on from there', async () => {
    const m = fakeModel('lifeos-read', 1);
    const net = new FakeNet();
    net.serve(m);
    const dest = join(dir, 'p0');
    net.cutAfter = 300;
    const err = await downloadPart(url0(m), dest, part0(m), { fetch: net.fetch }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ModelSetupError);
    expect((err as ModelSetupError).code).toBe('NETWORK');
    expect(readFileSync(dest).length).toBe(300);
    await downloadPart(url0(m), dest, part0(m), { fetch: net.fetch });
    expect(net.requests[1]?.range).toBe('bytes=300-');
    expect(readFileSync(dest).equals(m.parts[0]!)).toBe(true);
  });

  it('starts the part again when the server ignores the Range header', async () => {
    const m = fakeModel('lifeos-read', 1);
    const net = new FakeNet();
    net.serve(m);
    net.ignoreRange = true;
    const dest = join(dir, 'p0');
    writeFileSync(dest, m.parts[0]!.subarray(0, 400));
    await downloadPart(url0(m), dest, part0(m), { fetch: net.fetch });
    expect(readFileSync(dest).equals(m.parts[0]!)).toBe(true);
  });

  it('deletes a part whose checksum does not match and says so', async () => {
    const m = fakeModel('lifeos-read', 1);
    const net = new FakeNet();
    net.files.set(url0(m), bytes(1000, 99));
    const dest = join(dir, 'p0');
    const err = await downloadPart(url0(m), dest, part0(m), { fetch: net.fetch }).catch((e: unknown) => e);
    expect((err as ModelSetupError).code).toBe('CHECKSUM');
    expect(existsSync(dest)).toBe(false);
  });

  it('fetches a stale complete part once more instead of failing', async () => {
    const m = fakeModel('lifeos-read', 1);
    const net = new FakeNet();
    net.serve(m);
    const dest = join(dir, 'p0');
    writeFileSync(dest, bytes(1000, 50));
    await downloadPart(url0(m), dest, part0(m), { fetch: net.fetch });
    expect(readFileSync(dest).equals(m.parts[0]!)).toBe(true);
    expect(net.requests).toHaveLength(1);
  });

  it('reports an HTTP refusal', async () => {
    const m = fakeModel('lifeos-read', 1);
    const net = new FakeNet();
    const err = await downloadPart(url0(m), join(dir, 'p0'), part0(m), { fetch: net.fetch }).catch((e: unknown) => e);
    expect((err as ModelSetupError).code).toBe('HTTP');
    expect((err as Error).message).toContain('404');
  });
});

describe('the Ollama create request', () => {
  it('names the GGUF file by its blob digest and carries the trained template and parameters', () => {
    expect(createRequest('lifeos-read', 'q4.gguf', 'ab'.repeat(32), TEMPLATE, PARAMS)).toEqual({
      model: 'lifeos-read',
      files: { 'q4.gguf': `sha256:${'ab'.repeat(32)}` },
      template: TEMPLATE,
      parameters: PARAMS,
      stream: false,
    });
  });

  it('treats lifeos-read:latest as lifeos-read', () => {
    expect(missingModels(['lifeos-read', 'gemma4:e4b'], ['lifeos-read', 'lifeos-draft'])).toEqual(['lifeos-draft']);
  });
});

describe('setupModels', () => {
  const big = async () => 1e12;

  it('downloads, checks, uploads and creates every missing model, then deletes the parts', async () => {
    const read = fakeModel('lifeos-read', 1);
    const draft = fakeModel('lifeos-draft', 2);
    const net = new FakeNet();
    net.serve(read);
    net.serve(draft);
    net.tags = ['lifeos-draft', 'qwen3-embedding:0.6b'];
    const progress: SetupProgress[] = [];
    const log: DownloadLogEntry[] = [];
    const workDir = join(dir, 'downloads');
    const created = await setupModels({
      fetch: net.fetch,
      workDir,
      manifest: manifestFor([read, draft]),
      freeBytes: big,
      onProgress: (p) => progress.push(p),
      onDownload: (e) => log.push(e),
    });
    expect(created).toEqual(['lifeos-read']);
    expect(net.blobs.get(sha(read.whole))?.equals(read.whole)).toBe(true);
    expect(net.creates).toEqual([createRequest('lifeos-read', read.file, sha(read.whole), TEMPLATE, PARAMS)]);
    // The model that already existed was not downloaded.
    expect(net.requests.some((r) => r.url.includes('lifeos-draft.gguf'))).toBe(false);
    expect(log.map((e) => [e.url, e.bytes, e.status])).toEqual([
      [`${RELEASE}/lifeos-read.gguf.part00`, 1000, 'ok'],
      [`${RELEASE}/lifeos-read.gguf.part01`, 1000, 'ok'],
    ]);
    expect(progress.map((p) => p.step)).toEqual(expect.arrayContaining(['download', 'verify', 'register']));
    expect(progress.at(-1)).toMatchObject({ model: 'lifeos-read', index: 1, count: 1, step: 'register', done: 2000, total: 2000 });
    expect(existsSync(workDir)).toBe(false);
  });

  it('does not upload a blob Ollama already holds', async () => {
    const read = fakeModel('lifeos-read', 1);
    const net = new FakeNet();
    net.serve(read);
    net.blobs.set(sha(read.whole), read.whole);
    await setupModels({ fetch: net.fetch, workDir: join(dir, 'w'), manifest: manifestFor([read]), freeBytes: big });
    expect(net.requests.filter((r) => r.method === 'POST' && r.url.includes('/api/blobs/'))).toHaveLength(0);
    expect(net.creates).toHaveLength(1);
  });

  it('creates models under another name for a test run without touching the real ones', async () => {
    const read = fakeModel('lifeos-read', 1);
    const net = new FakeNet();
    net.serve(read);
    net.tags = ['lifeos-read'];
    const created = await setupModels({ fetch: net.fetch, workDir: join(dir, 'w'), manifest: manifestFor([read]), freeBytes: big, rename: (n) => n.replace('lifeos-', 'lifeos-test-') });
    expect(created).toEqual(['lifeos-test-read']);
  });

  it('refuses before downloading when the drive is too full, with the numbers', async () => {
    const read = fakeModel('lifeos-read', 1);
    const net = new FakeNet();
    net.serve(read);
    const err = await setupModels({ fetch: net.fetch, workDir: join(dir, 'w'), manifest: manifestFor([read]), freeBytes: async () => 1000 }).catch((e: unknown) => e);
    expect((err as ModelSetupError).code).toBe('NO_SPACE');
    expect(net.requests.some((r) => r.url.startsWith(RELEASE))).toBe(false);
    expect(plainError(err)).toMatch(/^Not enough free disk space: lifeos-read needs about 0\.5 GB free and the drive has 0\.0 GB\./);
  });

  it('rejects a joined file whose whole checksum does not match, and deletes the parts', async () => {
    const read = fakeModel('lifeos-read', 1);
    const net = new FakeNet();
    net.serve(read);
    const good = manifestFor([read]);
    const bad: ModelManifest = { ...good, models: good.models.map((m) => ({ ...m, sha256: 'f'.repeat(64) })) };
    const workDir = join(dir, 'w');
    const err = await setupModels({ fetch: net.fetch, workDir, manifest: bad, freeBytes: big }).catch((e: unknown) => e);
    expect((err as ModelSetupError).code).toBe('CHECKSUM');
    expect(existsSync(join(workDir, 'lifeos-read.gguf.part00'))).toBe(false);
    expect(net.creates).toHaveLength(0);
  });

  it('says Ollama is not running when it does not answer', async () => {
    const net = new FakeNet();
    net.ollamaUp = false;
    const err = await setupModels({ fetch: net.fetch, workDir: join(dir, 'w'), manifest: manifestFor([fakeModel('lifeos-read', 1)]), freeBytes: big }).catch((e: unknown) => e);
    expect((err as ModelSetupError).code).toBe('OLLAMA_STOPPED');
    expect(plainError(err)).toBe('Ollama stopped answering. Start Ollama and click Set up again; finished downloads are kept.');
  });

  it('passes on what Ollama said when it cannot create the model', async () => {
    const read = fakeModel('lifeos-read', 1);
    const net = new FakeNet();
    net.serve(read);
    net.createError = 'unsupported architecture';
    const err = await setupModels({ fetch: net.fetch, workDir: join(dir, 'w'), manifest: manifestFor([read]), freeBytes: big }).catch((e: unknown) => e);
    expect(plainError(err)).toBe('Ollama could not create lifeos-read: unsupported architecture. Updating Ollama may help.');
  });

  it('logs a failed download and keeps the partial part for the next click', async () => {
    const read = fakeModel('lifeos-read', 1);
    const net = new FakeNet();
    net.serve(read);
    net.cutAfter = 250;
    const log: DownloadLogEntry[] = [];
    const workDir = join(dir, 'w');
    const err = await setupModels({ fetch: net.fetch, workDir, manifest: manifestFor([read]), freeBytes: big, onDownload: (e) => log.push(e) }).catch((e: unknown) => e);
    expect(plainError(err)).toBe('The download of lifeos-read.gguf.part00 stopped. Check the internet connection and click Set up to carry on from where it stopped.');
    expect(log).toEqual([expect.objectContaining({ bytes: 250, status: 'failed' })]);
    expect(readFileSync(join(workDir, 'lifeos-read.gguf.part00')).length).toBe(250);
    await setupModels({ fetch: net.fetch, workDir, manifest: manifestFor([read]), freeBytes: big });
    expect(net.tags).toContain('lifeos-read');
  });
});

describe('modelSetupStatus', () => {
  it('lists the missing models and how much they take to download', async () => {
    const net = new FakeNet();
    net.tags = ['lifeos-screen'];
    const status = await modelSetupStatus(net.fetch);
    expect(status).toEqual({ ollama: true, missing: ['lifeos-read', 'lifeos-draft'], downloadBytes: 2 * 2783447008, source: 'github.com/gnanam1990/life-os' });
  });

  it('says when Ollama does not answer', async () => {
    const net = new FakeNet();
    net.ollamaUp = false;
    expect((await modelSetupStatus(net.fetch)).ollama).toBe(false);
  });
});

describe('the model manifest', () => {
  it('lists three models, each split into two parts of 1,391,723,504 bytes, 8.4 GB in all', () => {
    expect(MODEL_MANIFEST.models.map((m) => m.name)).toEqual(['lifeos-read', 'lifeos-screen', 'lifeos-draft']);
    for (const m of MODEL_MANIFEST.models) expect(m.parts.map((p) => p.size)).toEqual([1391723504, 1391723504]);
    expect(MODEL_MANIFEST.baseUrl).toBe('https://github.com/gnanam1990/life-os/releases/download/models-v1');
    expect((MODEL_MANIFEST.models.reduce((s, m) => s + m.size, 0) / 1e9).toFixed(1)).toBe('8.4');
  });

  it('creates models with the same template and parameters as qwen35.Modelfile.in', () => {
    const text = readFileSync(join(__dirname, '../../../../tools/local-model/ollama/task/qwen35.Modelfile.in'), 'utf8');
    const template = /TEMPLATE """([\s\S]*?)"""/.exec(text)?.[1];
    const params: Record<string, unknown> = {};
    for (const [, key, value] of text.matchAll(/^PARAMETER (\S+) (.+)$/gm)) {
      const v = Number.isNaN(Number(value)) ? value : Number(value);
      if (key === 'stop') params['stop'] = [...((params['stop'] as string[] | undefined) ?? []), v];
      else params[key as string] = v;
    }
    expect(MODEL_MANIFEST.template).toBe(template);
    expect(MODEL_MANIFEST.parameters).toEqual(params);
  });

  it('refuses a manifest whose parts do not add up', () => {
    const m = fakeModel('lifeos-read', 1);
    const raw = JSON.parse(JSON.stringify({ release: { page: 'https://x/y', baseUrl: 'https://x' }, ollama: { template: 't', parameters: {} }, models: { a: { file: 'a', sha256: sha(m.whole), size: 5, parts: [{ name: 'p', size: 4, sha256: sha(m.whole) }] } } })) as unknown;
    expect(() => parseManifest(raw)).toThrow(/do not add up/);
  });
});

describe('modelSetupController', () => {
  it('runs one setup at a time, keeps a download log in the data folder and reports plain errors', async () => {
    const read = fakeModel('lifeos-read', 1);
    const net = new FakeNet();
    net.serve(read);
    const progress: SetupProgress[] = [];
    const c = modelSetupController({ dataDir: dir, fetch: net.fetch, onProgress: (p) => progress.push(p), setup: { manifest: manifestFor([read]), freeBytes: async () => 1e12 } });
    expect(await c.status()).toMatchObject({ ollama: true, missing: ['lifeos-read'], running: false, log: [] });
    const first = c.start();
    expect(c.start()).toBe(first);
    expect(await first).toEqual({ ok: true, created: ['lifeos-read'] });
    const after = await c.status();
    expect(after.missing).toEqual([]);
    expect(after.log.map((e) => e.status)).toEqual(['ok', 'ok']);
    expect(JSON.parse(readFileSync(join(dir, 'model-downloads.json'), 'utf8'))).toHaveLength(2);
    expect(progress.length).toBeGreaterThan(0);

    net.ollamaUp = false;
    expect(await c.start()).toEqual({ ok: false, message: 'Ollama stopped answering. Start Ollama and click Set up again; finished downloads are kept.' });
  });
});
