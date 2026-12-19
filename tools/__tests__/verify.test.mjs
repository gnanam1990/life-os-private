import { rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { STEPS, formatSummary, pnpmCommand } from '../verify.mjs';

const meta = { commit: 'abc1234', platform: 'win32 10.0', node: '22.23.1' };

describe('pnpm verify', () => {
  it('runs every check that CI used to run, plus the web build, its bundle budget, the landing page build and e2e', () => {
    expect(STEPS.map((s) => s.name)).toEqual([
      'lint',
      'typecheck',
      'test',
      'scan:no-sample',
      'check:isomorphic',
      'build',
      'build:web',
      'check:bundle',
      'build:landing',
      'e2e',
    ]);
  });

  it('reports PASS only when no step failed', () => {
    const summary = formatSummary(
      [
        { name: 'lint', status: 'pass', ms: 1200 },
        { name: 'e2e', status: 'skip', ms: 0 },
      ],
      meta,
    );
    expect(summary).toContain('abc1234 on win32 10.0, node 22.23.1');
    expect(summary).toMatch(/lint\s+PASS 1\.2s/);
    expect(summary).toMatch(/e2e\s+SKIP$/m);
    expect(summary.endsWith('verify: PASS')).toBe(true);
  });

  it('names how many steps failed', () => {
    const summary = formatSummary(
      [
        { name: 'lint', status: 'fail', ms: 10 },
        { name: 'test', status: 'fail', ms: 10 },
        { name: 'build', status: 'pass', ms: 10 },
      ],
      meta,
    );
    expect(summary.endsWith('verify: FAIL (2 steps failed)')).toBe(true);
  });

  it('runs pnpm through node when launched by pnpm, so no shell is needed', () => {
    const pnpmScript = join(tmpdir(), `pnpm-launcher-${process.pid}.cjs`);
    writeFileSync(pnpmScript, '');
    try {
      const launched = pnpmCommand({ npm_execpath: pnpmScript });
      expect(launched).toEqual({ cmd: process.execPath, prefix: [pnpmScript], shell: false });
    } finally {
      rmSync(pnpmScript);
    }
  });

  it('runs a native pnpm binary directly', () => {
    const pnpmBinary = join(tmpdir(), `pnpm-native-${process.pid}.exe`);
    writeFileSync(pnpmBinary, '');
    try {
      expect(pnpmCommand({ npm_execpath: pnpmBinary })).toEqual({ cmd: pnpmBinary, prefix: [], shell: false });
    } finally {
      rmSync(pnpmBinary);
    }
  });

  it('falls back to the pnpm on PATH when the launcher is unknown or missing', () => {
    expect(pnpmCommand({}).cmd).toBe('pnpm');
    expect(pnpmCommand({ npm_execpath: join(tmpdir(), 'no-such-pnpm.cjs') }).cmd).toBe('pnpm');
  });
});
