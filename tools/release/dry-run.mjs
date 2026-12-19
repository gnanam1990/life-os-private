#!/usr/bin/env node
// dry-run — build every artifact the available secrets allow, labelled honestly.
// Desktop and mobile shells are built in the Claude lane's M14/M20; until those
// exist, this builds the core bundles and reports the shells as pending.
import { mkdir, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { writeChecksums } from './checksums.mjs';

const OUT = 'dist-release';

const SIGNING_SECRETS = {
  windows: 'WINDOWS_CODESIGN_CERT',
  macos: 'APPLE_DEVELOPER_ID',
  android: 'ANDROID_UPLOAD_KEY',
};

async function main() {
  await mkdir(OUT, { recursive: true });

  for (const platform of ['browser', 'node']) {
    const outfile = `${OUT}/app-core.${platform}.js`;
    await build({
      entryPoints: ['packages/app-core/src/index.ts'],
      bundle: true,
      platform,
      format: 'esm',
      outfile,
      logLevel: 'silent',
    });
    console.log(`built ${outfile}`);
  }

  const report = [];
  for (const [platform, secret] of Object.entries(SIGNING_SECRETS)) {
    const signed = Boolean(process.env[secret]);
    report.push({ platform, artifact: 'pending M14/M20', signed, label: signed ? 'signed' : 'unsigned' });
  }
  await writeFile(`${OUT}/release-report.json`, JSON.stringify(report, null, 2) + '\n');

  const sums = await writeChecksums(OUT);
  process.stdout.write(sums);
  console.log('dry run complete');
}

await main();
