// Spawn specs for `pnpm dev`, kept free of side effects so they can be tested.
//
// Every process is started as `node <script>` (or the venv's Python) rather
// than through `npx`/`pnpm` shims. On Windows those shims are `.cmd` files that
// `child_process.spawn` refuses to run without a shell, and a shell would also
// break Ctrl-C clean-up because killing the shell leaves its child running.

import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

/** Path of the OCR worker's virtualenv interpreter for the given platform. */
export function venvPython(ocrDir, platform = process.platform) {
  return platform === 'win32'
    ? join(ocrDir, '.venv', 'Scripts', 'python.exe')
    : join(ocrDir, '.venv', 'bin', 'python3');
}

/** The one-line setup hint printed when the OCR virtualenv is missing. */
export function ocrSetupHint(platform = process.platform) {
  const steps =
    platform === 'win32'
      ? 'cd workers\\ocr; py -3.12 -m venv .venv; .venv\\Scripts\\pip install -r requirements.txt'
      : 'cd workers/ocr && python3.12 -m venv .venv && .venv/bin/pip install -r requirements.txt';
  return `[ocr] virtualenv missing — run: ${steps}. Invoice reading stays not-set-up; typed entry works.`;
}

/** Absolute path of Vite's CLI as installed for the web app. */
export function viteCli(root) {
  const require = createRequire(join(root, 'apps', 'web', 'package.json'));
  return join(dirname(require.resolve('vite/package.json')), 'bin', 'vite.js');
}

/**
 * The spawn specs for the service, the OCR worker and the web shell.
 * `execPath` is the running Node binary so no PATH lookup is needed.
 */
export function devCommands({ root, platform = process.platform, execPath = process.execPath }) {
  const ocrDir = join(root, 'workers', 'ocr');
  return {
    service: { cmd: execPath, args: ['--import', 'tsx', join('apps', 'service', 'src', 'main.ts')], cwd: root },
    ocr: { cmd: venvPython(ocrDir, platform), args: ['-m', 'ocr_worker.server'], cwd: ocrDir },
    web: { cmd: execPath, args: [viteCli(root)], cwd: join(root, 'apps', 'web') },
  };
}
