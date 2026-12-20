// The three trained agent models the desktop app sets up: where each file is published, its
// parts and their checksums, and the Ollama template and parameters they are created with. The
// one source is tools/local-model/ollama/task/manifest.json, which the setup scripts read too;
// esbuild bundles it into the main process.

import manifestJson from '../../../../tools/local-model/ollama/task/manifest.json';

export interface ModelPart {
  readonly name: string;
  readonly size: number;
  readonly sha256: string;
}

export interface TaskModel {
  /** The Ollama name the app calls, e.g. lifeos-read. */
  readonly name: string;
  /** The GGUF file name the model is created from. */
  readonly file: string;
  /** sha256 of the whole (joined) GGUF file. */
  readonly sha256: string;
  readonly size: number;
  readonly parts: readonly ModelPart[];
}

export interface ModelManifest {
  readonly releasePage: string;
  readonly baseUrl: string;
  readonly template: string;
  readonly parameters: Readonly<Record<string, unknown>>;
  readonly models: readonly TaskModel[];
}

const HEX64 = /^[0-9a-f]{64}$/;

/** Checks the manifest's shape so a bad edit fails loudly instead of downloading the wrong thing. */
export function parseManifest(raw: unknown): ModelManifest {
  const fail = (what: string): never => {
    throw new Error(`model manifest: ${what}`);
  };
  const obj = (v: unknown, what: string): Record<string, unknown> =>
    v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : fail(what);
  const str = (v: unknown, what: string): string => (typeof v === 'string' && v !== '' ? v : fail(what));
  const size = (v: unknown, what: string): number => (typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : fail(what));
  const hash = (v: unknown, what: string): string => (typeof v === 'string' && HEX64.test(v) ? v : fail(what));

  const root = obj(raw, 'not an object');
  const release = obj(root['release'], 'release missing');
  const ollama = obj(root['ollama'], 'ollama missing');
  const baseUrl = str(release['baseUrl'], 'release.baseUrl missing');
  if (!baseUrl.startsWith('https://')) fail('release.baseUrl must be https');
  const models = Object.entries(obj(root['models'], 'models missing')).map(([name, value]) => {
    const m = obj(value, `${name} not an object`);
    const parts = Array.isArray(m['parts']) ? m['parts'] : fail(`${name}.parts missing`);
    const parsedParts = parts.map((p, i) => {
      const part = obj(p, `${name}.parts[${i}]`);
      return { name: str(part['name'], `${name}.parts[${i}].name`), size: size(part['size'], `${name}.parts[${i}].size`), sha256: hash(part['sha256'], `${name}.parts[${i}].sha256`) };
    });
    const total = size(m['size'], `${name}.size`);
    if (parsedParts.reduce((sum, p) => sum + p.size, 0) !== total) fail(`${name}: part sizes do not add up to size`);
    return { name, file: str(m['file'], `${name}.file`), sha256: hash(m['sha256'], `${name}.sha256`), size: total, parts: parsedParts };
  });
  return {
    releasePage: str(release['page'], 'release.page missing'),
    baseUrl,
    template: str(ollama['template'], 'ollama.template missing'),
    parameters: obj(ollama['parameters'], 'ollama.parameters missing'),
    models,
  };
}

export const MODEL_MANIFEST: ModelManifest = parseManifest(manifestJson);

/** Total bytes to download for these models. */
export function downloadBytes(models: readonly TaskModel[]): number {
  return models.reduce((sum, m) => sum + m.size, 0);
}

/** "8.4 GB": decimal gigabytes, one decimal, as download sizes are usually given. */
export function formatGigabytes(bytes: number): string {
  return `${(bytes / 1e9).toFixed(1)} GB`;
}
