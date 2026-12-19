// M18 test: every URL in the README and the post drafts must open.
// Run: node docs/submission/link-check.mjs — exits non-zero on any dead link.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..', '..');
const files = [
  'README.md',
  'docs/build-pack/07-demo-and-submission/x-thread-draft.md',
  'docs/build-pack/07-demo-and-submission/writeup-draft.md',
];

const urlRe = /https?:\/\/[^\s)\]"'>]+/g;
let failures = 0;

for (const file of files) {
  const text = readFileSync(join(root, file), 'utf8');
  const urls = text.match(urlRe) ?? [];
  for (const raw of urls) {
    const url = raw.replace(/[.,;]+$/, '');
    // Placeholders that name a service but are not meant to open as pages.
    if (url.includes('127.0.0.1') || url.includes('localhost')) continue;
    try {
      const res = await fetch(url, { method: 'HEAD', redirect: 'follow' });
      if (res.status >= 400) {
        // Some hosts refuse HEAD; retry with GET before failing.
        const get = await fetch(url, { method: 'GET', redirect: 'follow' });
        if (get.status >= 400) {
          process.stdout.write(`FAIL ${file}: ${url} -> ${get.status}\n`);
          failures++;
        } else {
          process.stdout.write(`ok ${url}\n`);
        }
      } else {
        process.stdout.write(`ok ${url}\n`);
      }
    } catch {
      process.stdout.write(`FAIL ${file}: ${url} -> network error\n`);
      failures++;
    }
  }
}

if (failures > 0) {
  process.stdout.write(`link-check: ${failures} dead links\n`);
  process.exit(1);
}
process.stdout.write('link-check: all URLs open\n');
