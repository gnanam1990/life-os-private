// `pnpm dev`: starts the three local processes of Life OS — the HTTP service
// on 127.0.0.1:8787, the web shell on localhost:5173, and the OCR worker on
// 127.0.0.1:8791. All three are real processes; Ctrl-C stops them together.
// Works on Windows, macOS and Linux: see tools/dev-commands.mjs.

import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { devCommands, ocrSetupHint } from './dev-commands.mjs';

const root = process.cwd();
const ocrToken = randomBytes(16).toString('hex');
const dataDir = process.env['DATA_DIR'] ?? join(homedir(), '.lifeos');
const commands = devCommands({ root });

const children = [];
function start(name, { cmd, args, cwd }, env = {}) {
  const child = spawn(cmd, args, {
    cwd,
    env: { ...process.env, DO_NOT_TRACK: '1', ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (d) => process.stdout.write(`[${name}] ${d}`));
  child.stderr.on('data', (d) => process.stderr.write(`[${name}] ${d}`));
  child.on('error', (error) => process.stderr.write(`[${name}] failed to start: ${error.message}\n`));
  children.push(child);
  return child;
}

// The web shell needs the session token the service mints at launch. The
// service writes a fresh token file before it starts listening, so the web
// shell is started only after the service reports that it is listening — a
// token file left over from an earlier run would otherwise be read first.
// The token never appears in a log line.
function startWeb() {
  const tokenFile = join(dataDir, 'session-token');
  if (!existsSync(tokenFile)) {
    process.stderr.write('[web] service never wrote its session token; web shell not started\n');
    return;
  }
  const token = readFileSync(tokenFile, 'utf8').trim();
  start('web', commands.web, { VITE_SESSION_TOKEN: token });
}

// The OCR token is generated fresh per dev session and passed to both sides
// through the environment. It is never written to disk or printed.
const service = start('service', commands.service, { LIFEOS_OCR_TOKEN: ocrToken, DATA_DIR: dataDir });
let webStarted = false;
service.stdout.on('data', (d) => {
  if (!webStarted && String(d).includes('listening on')) {
    webStarted = true;
    startWeb();
  }
});
service.on('exit', (code) => {
  if (!webStarted) process.stderr.write(`[service] exited with code ${code} before listening; web shell not started\n`);
});

if (existsSync(commands.ocr.cmd)) {
  start('ocr', commands.ocr, { LIFEOS_OCR_TOKEN: ocrToken });
} else {
  process.stdout.write(`${ocrSetupHint()}\n`);
}

function stopAll() {
  for (const c of children) c.kill();
  process.exit(0);
}
process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);
