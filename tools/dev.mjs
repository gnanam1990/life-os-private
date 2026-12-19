// `pnpm dev`: starts the three local processes of Life OS — the HTTP service
// on 127.0.0.1:8787, the web shell on localhost:5173, and the OCR worker on
// 127.0.0.1:8791. All three are real processes; Ctrl-C stops them together.

import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';

const root = process.cwd();
const ocrToken = randomBytes(16).toString('hex');
const venvPython = join(root, 'workers', 'ocr', '.venv', 'bin', 'python3');

const children = [];
function start(name, cmd, args, env = {}) {
  const child = spawn(cmd, args, {
    cwd: root,
    env: { ...process.env, DO_NOT_TRACK: '1', ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (d) => process.stdout.write(`[${name}] ${d}`));
  child.stderr.on('data', (d) => process.stderr.write(`[${name}] ${d}`));
  children.push(child);
  return child;
}

// The OCR token is generated fresh per dev session and passed to both sides
// through the environment. It is never written to disk or printed.
start('service', 'npx', ['tsx', 'apps/service/src/main.ts'], { LIFEOS_OCR_TOKEN: ocrToken });
start('ocr', venvPython, ['-m', 'ocr_worker.server'], { LIFEOS_OCR_TOKEN: ocrToken });
start('web', 'pnpm', ['--filter', '@lifeos/app-web', 'dev']);

process.on('SIGINT', () => {
  for (const c of children) c.kill();
  process.exit(0);
});
process.on('SIGTERM', () => {
  for (const c of children) c.kill();
  process.exit(0);
});
