// `pnpm test:live`: runs the suite with LIVE=1 so the owner-key journeys run.
// A script instead of `LIVE=1 vitest run`, which only works in POSIX shells.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const vitest = join(dirname(require.resolve('vitest/package.json')), 'vitest.mjs');
const result = spawnSync(process.execPath, [vitest, 'run', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, LIVE: '1' },
});
if (result.error) {
  process.stderr.write(`test:live could not start vitest: ${result.error.message}\n`);
  process.exit(1);
}
process.exit(result.status ?? 1);
