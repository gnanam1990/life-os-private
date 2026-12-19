// `pnpm dev`: starts the three local processes of Life OS — the HTTP service
// on 127.0.0.1:8787, the web shell on localhost:5173, and the OCR worker on
// 127.0.0.1:8791. All three are real processes; Ctrl-C stops them together.

import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const root = process.cwd();
const ocrToken = randomBytes(16).toString('hex');
const ocrDir = join(root, 'workers', 'ocr');
const venvPython = join(ocrDir, '.venv', 'bin', 'python3');
const dataDir = process.env['DATA_DIR'] ?? join(homedir(), '.lifeos');

const children = [];
function start(name, cmd, args, env = {}, cwd = root) {
  const child = spawn(cmd, args, {
    cwd,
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

if (existsSync(venvPython)) {
  start('ocr', venvPython, ['-m', 'ocr_worker.server'], { LIFEOS_OCR_TOKEN: ocrToken }, ocrDir);
} else {
  process.stdout.write('[ocr] virtualenv missing — run: cd workers/ocr && python3.12 -m venv .venv && .venv/bin/pip install -r requirements.txt. Invoice reading stays not-set-up; typed entry works.\n');
}

// The web shell needs the session token the service mints at launch; wait for
// the token file, then start Vite with it in the environment. The token never
// appears in a log line.
function startWeb(tries) {
  if (!existsSync(join(dataDir, 'session-token'))) {
    if (tries > 60) {
      process.stderr.write('[web] service never wrote its session token; web shell not started\n');
      return;
    }
    setTimeout(() => startWeb(tries + 1), 500);
    return;
  }
  const token = readFileSync(join(dataDir, 'session-token'), 'utf8').trim();
  start('web', 'pnpm', ['--filter', '@lifeos/app-web', 'dev'], { VITE_SESSION_TOKEN: token });
}
startWeb(0);

process.on('SIGINT', () => {
  for (const c of children) c.kill();
  process.exit(0);
});
process.on('SIGTERM', () => {
  for (const c of children) c.kill();
  process.exit(0);
});
