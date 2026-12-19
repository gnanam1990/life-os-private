#!/usr/bin/env node
// scan:no-sample — fails when case-like filler data exists in application code.
// Allowed locations: **/__tests__/**, **/fixtures/**, e2e/**, docs/**.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.argv[2] ?? '.';
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.next', 'coverage', '.venv', '.gradle']);
// Git-ignored copies made by the mobile and desktop builds: the web bundle
// copied into the native projects and the desktop renderer, Capacitor's own
// runtime files, the desktop native-module staging and the packed installers.
// Their sources are scanned.
const GENERATED_DIRS = new Set([
  'apps/desktop/renderer',
  'apps/desktop/native-staging',
  'apps/desktop/dist-installers',
  'apps/mobile/www',
  'apps/mobile/android/build',
  'apps/mobile/android/app/build',
  'apps/mobile/android/app/src/main/assets',
  'apps/mobile/android/capacitor-cordova-android-plugins',
  'apps/mobile/ios/App/App/public',
  'apps/mobile/ios/capacitor-cordova-ios-plugins',
]);
const ALLOWED_SEGMENTS = ['__tests__', 'fixtures', 'e2e', 'docs'];
const SCAN_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.py']);
const SELF = 'tools/scan-no-sample.mjs';

const PATTERNS = [
  /\bsample\s*(data|invoice|case|offer|user|household)\b/i,
  /\bmock(s|ed|ing)?\b/i,
  /\blorem\b/i,
  /\bplaceholder\b(?!\s*=)/i,
  /\bfake\b/i,
  /\bcanned\b/i,
  /\bdummy\b/i,
  /\bdemo\b/i,
  /\bexample\.com\b/i,
  /\btest@test\b/i,
  /\bfoo\s+bar\b/i,
];

function isAllowed(path) {
  const segments = path.split('/');
  return segments.some((s) => ALLOWED_SEGMENTS.includes(s));
}

function walk(dir, out) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const rel = relative(root, full).replaceAll('\\', '/');
    if (statSync(full).isDirectory()) {
      if (!GENERATED_DIRS.has(rel)) walk(full, out);
    } else if (SCAN_EXTENSIONS.has(full.slice(full.lastIndexOf('.'))) && rel !== SELF && !isAllowed(rel)) {
      out.push(rel);
    }
  }
}

const files = [];
walk(root, files);

let failures = 0;
for (const rel of files) {
  const text = readFileSync(join(root, rel), 'utf8');
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    for (const pattern of PATTERNS) {
      if (pattern.test(line)) {
        console.error(`scan:no-sample violation ${rel}:${i + 1}: ${line.trim().slice(0, 120)}`);
        failures++;
      }
    }
  });
}

if (failures > 0) {
  console.error(`scan:no-sample failed with ${failures} violation(s)`);
  process.exit(1);
}
console.log(`scan:no-sample passed (${files.length} files scanned)`);
