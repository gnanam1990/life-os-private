import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseArgs, sha256 } from '../stage-assets.mjs';

describe('stage-assets', () => {
  it('reads platform=path pairs and refuses anything else', () => {
    expect(parseArgs(['windows=C:/a b/setup.exe', 'android=x.apk'])).toEqual({ windows: 'C:/a b/setup.exe', android: 'x.apk' });
    expect(() => parseArgs(['setup.exe'])).toThrow(/platform=path/);
  });

  it('hashes the file bytes with SHA-256', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'stage-')), 'f.bin');
    writeFileSync(file, 'abc');
    expect(sha256(file)).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});
