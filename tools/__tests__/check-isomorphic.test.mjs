import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { afterAll, expect, it } from 'vitest';

const dirs = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

const NODE_BUILTINS = new Set(['fs', 'path', 'os', 'crypto']);

function makePlugin() {
  return {
    name: 'reject-node-builtins',
    setup(b) {
      b.onResolve({ filter: /^node:/ }, (args) => ({ path: args.path, namespace: 'node-builtin' }));
      for (const name of NODE_BUILTINS) {
        b.onResolve({ filter: new RegExp(`^${name}$`) }, (args) => ({
          path: args.path,
          namespace: 'node-builtin',
        }));
      }
      b.onLoad({ filter: /.*/, namespace: 'node-builtin' }, (args) => {
        throw new Error(`Node built-in import "${args.path}" is not allowed`);
      });
    },
  };
}

async function tryBundle(entry) {
  try {
    await build({
      entryPoints: [entry],
      bundle: true,
      platform: 'browser',
      write: false,
      logLevel: 'silent',
      plugins: [makePlugin()],
    });
    return true;
  } catch {
    return false;
  }
}

// esbuild cold-starts per bundle; under a full parallel test run that can pass
// vitest's 5 s default without anything being wrong.
const BUNDLE_TIMEOUT_MS = 30_000;

it('a planted node:fs import fails the check', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'iso-test-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'src'), { recursive: true });
  writeFileSync(join(dir, 'src/entry.ts'), "import { readFileSync } from 'node:fs';\nexport const x = readFileSync;\n");
  expect(await tryBundle(join(dir, 'src/entry.ts'))).toBe(false);
}, BUNDLE_TIMEOUT_MS);

it('a clean entry passes the check', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'iso-test-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'src'), { recursive: true });
  writeFileSync(join(dir, 'src/entry.ts'), 'export const x = new Uint8Array(4);\n');
  expect(await tryBundle(join(dir, 'src/entry.ts'))).toBe(true);
}, BUNDLE_TIMEOUT_MS);
