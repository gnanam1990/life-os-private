#!/usr/bin/env node
// checksums — write and verify the SHA-256 checksum file for release artifacts.
import { createHash } from 'node:crypto';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

export async function sha256OfFile(path) {
  const data = await readFile(path);
  return createHash('sha256').update(data).digest('hex');
}

export async function writeChecksums(dir, outFile = 'SHA256SUMS') {
  const entries = await readdir(dir);
  const artifacts = entries.filter((name) => name !== outFile && !name.startsWith('.'));
  const lines = [];
  for (const name of artifacts.sort()) {
    const digest = await sha256OfFile(join(dir, name));
    lines.push(`${digest}  ${name}`);
  }
  const content = lines.join('\n') + '\n';
  await writeFile(join(dir, outFile), content);
  return content;
}

// The checksum file matches every artifact.
export async function verifyChecksums(dir, outFile = 'SHA256SUMS') {
  const content = await readFile(join(dir, outFile), 'utf8');
  const mismatches = [];
  for (const line of content.trim().split('\n')) {
    const [digest, name] = line.split(/\s+/);
    const actual = await sha256OfFile(join(dir, name));
    if (actual !== digest) mismatches.push(name);
  }
  return { ok: mismatches.length === 0, mismatches };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2] ?? 'dist-release';
  const content = await writeChecksums(dir);
  process.stdout.write(content);
}
