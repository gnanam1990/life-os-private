import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { devCommands, ocrSetupHint, venvPython, viteCli } from '../dev-commands.mjs';

const root = join(import.meta.dirname, '..', '..');

describe('pnpm dev spawn specs', () => {
  it('uses the Windows virtualenv layout on win32 and the POSIX layout elsewhere', () => {
    expect(venvPython('ocr', 'win32')).toBe(join('ocr', '.venv', 'Scripts', 'python.exe'));
    expect(venvPython('ocr', 'linux')).toBe(join('ocr', '.venv', 'bin', 'python3'));
    expect(venvPython('ocr', 'darwin')).toBe(join('ocr', '.venv', 'bin', 'python3'));
  });

  it('prints setup steps that match the platform', () => {
    expect(ocrSetupHint('win32')).toContain('.venv\\Scripts\\pip');
    expect(ocrSetupHint('linux')).toContain('.venv/bin/pip');
  });

  it('starts node directly, never through npx or pnpm shims', () => {
    const commands = devCommands({ root, platform: 'win32', execPath: 'node-binary' });
    expect(commands.service.cmd).toBe('node-binary');
    expect(commands.service.args.slice(0, 2)).toEqual(['--import', 'tsx']);
    expect(commands.web.cmd).toBe('node-binary');
    for (const spec of Object.values(commands)) {
      expect(spec.cmd).not.toMatch(/^(npx|pnpm)(\.cmd)?$/);
    }
  });

  it('resolves the installed Vite CLI and the service entry point', () => {
    expect(existsSync(viteCli(root))).toBe(true);
    const { service } = devCommands({ root });
    expect(existsSync(join(service.cwd, service.args[2]))).toBe(true);
  });
});
