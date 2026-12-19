// `pnpm verify`: the local replacement for CI (GitHub Actions cannot run for
// this repo; see docs/LOCAL-CI.md). Runs every check in order, keeps going
// after a failure so one run shows everything that is wrong, prints a short
// summary and exits non-zero if any step failed.
//
//   pnpm verify            all steps, including the end-to-end journeys
//   pnpm verify --no-e2e   skip the e2e step (it starts real local servers)

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { platform, release } from 'node:os';
import { pathToFileURL } from 'node:url';

export const STEPS = [
  { name: 'lint', args: ['run', 'lint'] },
  { name: 'typecheck', args: ['run', 'typecheck'] },
  { name: 'test', args: ['run', 'test'] },
  { name: 'scan:no-sample', args: ['run', 'scan:no-sample'] },
  { name: 'check:isomorphic', args: ['run', 'check:isomorphic'] },
  { name: 'build', args: ['run', 'build'] },
  { name: 'build:web', args: ['--filter', '@lifeos/app-web', 'run', 'build'] },
  { name: 'check:bundle', args: ['run', 'check:bundle'] },
  { name: 'build:landing', args: ['--filter', '@lifeos/app-landing', 'run', 'build'] },
  { name: 'e2e', args: ['run', 'e2e'] },
];

/** How to invoke pnpm without a shell: through the pnpm script that launched us when known. */
export function pnpmCommand(env = process.env) {
  const execPath = env['npm_execpath'];
  if (execPath && /pnpm/i.test(execPath) && existsSync(execPath)) {
    // pnpm 12 can be a native binary; older releases are a JavaScript entry point.
    return /\.(c|m)?js$/i.test(execPath)
      ? { cmd: process.execPath, prefix: [execPath], shell: false }
      : { cmd: execPath, prefix: [], shell: false };
  }
  // Fixed arguments only, so a shell is safe here; it is needed to find pnpm.cmd on Windows.
  return { cmd: 'pnpm', prefix: [], shell: process.platform === 'win32' };
}

/** Render the summary block printed at the end and pasted into PR bodies. */
export function formatSummary(results, meta) {
  const width = Math.max(...results.map((r) => r.name.length));
  const lines = results.map((r) => {
    const status = r.status === 'pass' ? 'PASS' : r.status === 'skip' ? 'SKIP' : 'FAIL';
    const time = r.status === 'skip' ? '' : ` ${(r.ms / 1000).toFixed(1)}s`;
    return `  ${r.name.padEnd(width)}  ${status}${time}`;
  });
  const failed = results.filter((r) => r.status === 'fail').length;
  const verdict = failed === 0 ? 'verify: PASS' : `verify: FAIL (${failed} step${failed === 1 ? '' : 's'} failed)`;
  return [`pnpm verify — ${meta.commit} on ${meta.platform}, node ${meta.node}`, ...lines, verdict].join('\n');
}

function gitCommit() {
  const result = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' });
  const dirty = spawnSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).stdout.trim().length > 0;
  return result.status === 0 ? `${result.stdout.trim()}${dirty ? '+dirty' : ''}` : 'unknown';
}

function main() {
  const skipE2e = process.argv.includes('--no-e2e');
  const pnpm = pnpmCommand();
  const results = [];
  for (const step of STEPS) {
    if (step.name === 'e2e' && skipE2e) {
      results.push({ name: step.name, status: 'skip', ms: 0 });
      continue;
    }
    process.stdout.write(`\n=== verify: ${step.name} ===\n`);
    const started = Date.now();
    const run = spawnSync(pnpm.cmd, [...pnpm.prefix, ...step.args], { stdio: 'inherit', shell: pnpm.shell });
    if (run.error) process.stderr.write(`verify: could not start ${step.name}: ${run.error.message}\n`);
    results.push({ name: step.name, status: run.status === 0 ? 'pass' : 'fail', ms: Date.now() - started });
  }
  const summary = formatSummary(results, {
    commit: gitCommit(),
    platform: `${platform()} ${release()}`,
    node: process.versions.node,
  });
  process.stdout.write(`\n${summary}\n`);
  process.exit(results.some((r) => r.status === 'fail') ? 1 : 0);
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) main();
