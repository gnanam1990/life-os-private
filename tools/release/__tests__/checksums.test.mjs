import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { verifyChecksums, writeChecksums } from '../checksums.mjs';

it('the checksum file matches every artifact and a change is detected', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lifeos-release-'));
  await writeFile(join(dir, 'lifeos-linux-x64.AppImage'), 'artifact-bytes-a');
  await writeFile(join(dir, 'lifeos-windows-x64.exe'), 'artifact-bytes-b');

  const content = await writeChecksums(dir);
  expect(content).toContain('lifeos-linux-x64.AppImage');
  expect(content).toContain('lifeos-windows-x64.exe');

  const verified = await verifyChecksums(dir);
  expect(verified.ok).toBe(true);
  expect(verified.mismatches).toEqual([]);

  await writeFile(join(dir, 'lifeos-windows-x64.exe'), 'tampered-bytes');
  const broken = await verifyChecksums(dir);
  expect(broken.ok).toBe(false);
  expect(broken.mismatches).toEqual(['lifeos-windows-x64.exe']);
});
