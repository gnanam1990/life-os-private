import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs build scripts carry no type declarations
import { gradleCommand } from '../../scripts/gradle.mjs';
// @ts-expect-error plain .mjs build scripts carry no type declarations
import { capNode } from '../../scripts/cap.mjs';

describe('mobile build scripts', () => {
  it('use gradlew.bat on Windows and ./gradlew elsewhere', () => {
    expect(gradleCommand('win32')).toEqual({ cmd: 'gradlew.bat', shell: true });
    expect(gradleCommand('linux')).toEqual({ cmd: './gradlew', shell: false });
    expect(gradleCommand('darwin')).toEqual({ cmd: './gradlew', shell: false });
  });

  it('run the Capacitor CLI on Node 24, taking CAP_NODE when this Node is older', () => {
    expect(capNode('24.1.0', {}, 'node24')).toEqual({ ok: true, node: 'node24' });
    expect(capNode('22.23.1', { CAP_NODE: process.execPath }, 'node22')).toEqual({ ok: true, node: process.execPath });
    const missing = capNode('22.23.1', {}, 'node22');
    expect(missing.ok).toBe(false);
    expect(missing.error).toMatch(/CAP_NODE/);
  });

  it('package scripts never call a POSIX-only wrapper or the bare cap binary', () => {
    const pkg = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    for (const script of Object.values(pkg.scripts)) {
      expect(script).not.toMatch(/\.\/gradlew|(^|&& )cap /);
    }
  });
});
