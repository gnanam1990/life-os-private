#!/usr/bin/env node
// stage-assets: copies built installers into dist-release/ under the fixed
// asset names from apps/landing/src/downloads.json, then records each file's
// size and SHA-256 back into that config, so the landing page's download
// buttons and the release assets cannot drift apart.
//
//   node tools/release/stage-assets.mjs windows=<path-to-setup.exe> android=<path-to.apk> [macos=<path-to.dmg>]
//
// A platform you do not pass keeps whatever the config already says.
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const CONFIG = join('apps', 'landing', 'src', 'downloads.json');
const OUT = 'dist-release';

export function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

export function parseArgs(argv) {
  const pairs = {};
  for (const arg of argv) {
    const at = arg.indexOf('=');
    if (at <= 0) throw new Error(`expected platform=path, got: ${arg}`);
    pairs[arg.slice(0, at)] = arg.slice(at + 1);
  }
  return pairs;
}

function main() {
  const config = JSON.parse(readFileSync(CONFIG, 'utf8'));
  const sources = parseArgs(process.argv.slice(2));
  mkdirSync(OUT, { recursive: true });
  for (const [platform, source] of Object.entries(sources)) {
    const entry = config.platforms[platform];
    if (!entry) throw new Error(`unknown platform: ${platform}`);
    const target = join(OUT, entry.asset);
    copyFileSync(source, target);
    entry.bytes = statSync(target).size;
    entry.sha256 = sha256(target);
    process.stdout.write(`${entry.sha256}  ${entry.asset}  (${entry.bytes} bytes)\n`);
  }
  writeFileSync(CONFIG, `${JSON.stringify(config, null, 2)}\n`);
  const sums = Object.values(config.platforms)
    .filter((p) => p.sha256)
    .map((p) => `${p.sha256}  ${p.asset}\n`)
    .join('');
  writeFileSync(join(OUT, 'SHA256SUMS'), sums);
  process.stdout.write(`updated ${CONFIG} and ${OUT}/SHA256SUMS\n`);
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) main();
