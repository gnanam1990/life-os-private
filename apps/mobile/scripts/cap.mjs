// Runs the Capacitor CLI. @capacitor/cli 9 requires Node 24, while the rest of
// the repo builds on Node 22.13+. If this Node is older than 24, the CLI runs
// with the Node binary named by CAP_NODE (for example a portable Node 24).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const REQUIRED_MAJOR = 24;

/** Chooses the Node binary for the Capacitor CLI, or explains what is missing. */
export function capNode(version = process.versions.node, env = process.env, execPath = process.execPath) {
  if (Number.parseInt(version.split('.')[0] ?? '0', 10) >= REQUIRED_MAJOR) return { ok: true, node: execPath };
  const override = env['CAP_NODE'];
  if (override !== undefined && override !== '' && existsSync(override)) return { ok: true, node: override };
  return {
    ok: false,
    error: `Capacitor CLI needs Node ${REQUIRED_MAJOR}+; this is Node ${version}. Set CAP_NODE to a Node ${REQUIRED_MAJOR} binary.`,
  };
}

function capCli() {
  const require = createRequire(import.meta.url);
  return join(dirname(require.resolve('@capacitor/cli/package.json')), 'bin', 'capacitor');
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const chosen = capNode();
  if (!chosen.ok) {
    process.stderr.write(`${chosen.error}\n`);
    process.exit(1);
  }
  const result = spawnSync(chosen.node, [capCli(), ...process.argv.slice(2)], { stdio: 'inherit' });
  if (result.error) process.stderr.write(`cap: could not start: ${result.error.message}\n`);
  process.exit(result.status ?? 1);
}
