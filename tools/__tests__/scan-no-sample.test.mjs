import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { afterAll, expect, it } from 'vitest';

const dirs = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

function setup(files) {
  const dir = mkdtempSync(join(tmpdir(), 'scan-test-'));
  dirs.push(dir);
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(join(dir, rel.split('/').slice(0, -1).join('/')), { recursive: true });
    writeFileSync(join(dir, rel), content);
  }
  return dir;
}

function runScan(dir) {
  try {
    execFileSync('node', ['tools/scan-no-sample.mjs', dir], { encoding: 'utf8' });
    return { code: 0 };
  } catch (error) {
    return { code: error.status ?? 1, output: String(error.stderr ?? '') };
  }
}

it('catches a planted filler-data file in application code', () => {
  const dir = setup({ 'packages/core/src/bad.ts': 'const x = mock();' });
  const result = runScan(dir);
  expect(result.code).toBe(1);
  expect(result.output).toContain('bad.ts');
});

it('passes when filler words live only under fixtures/ and __tests__/', () => {
  const dir = setup({
    'fixtures/monid/recorded/x.ts': 'const mock = 1;',
    'packages/core/src/__tests__/x.test.ts': 'const placeholder = 1;',
    'packages/core/src/clean.ts': 'export const answer = 42;',
  });
  expect(runScan(dir).code).toBe(0);
});

it('skips the desktop build output, whose sources are scanned where they live', () => {
  const dir = setup({
    'apps/desktop/renderer/assets/index-abc.js': 'const placeholder = "Saving...";',
    'apps/desktop/native-staging/node_modules/x/index.js': 'const mock = 1;',
    'apps/desktop/dist-installers/mac-arm64/app.js': 'const demo = 1;',
    'apps/desktop/src/main.ts': 'export const ok = 1;',
  });
  expect(runScan(dir).code).toBe(0);
});

it('still scans the desktop sources next to that output', () => {
  const dir = setup({ 'apps/desktop/src/bad.ts': 'const x = mock();' });
  expect(runScan(dir).code).toBe(1);
});
