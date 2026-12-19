#!/usr/bin/env node
// build — bundles the isomorphic core to prove it builds for browser and node targets.
import { build } from 'esbuild';

for (const platform of ['browser', 'node']) {
  await build({
    entryPoints: ['packages/app-core/src/index.ts'],
    bundle: true,
    platform,
    format: 'esm',
    outfile: `dist/app-core.${platform}.js`,
    logLevel: 'silent',
  });
  console.log(`built dist/app-core.${platform}.js`);
}
