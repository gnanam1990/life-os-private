// Exports the first-choice training set and the held-out evaluation set from
// a vault. Run: pnpm --filter @lifeos/local-model-kit export -- --vault <vault id>
// Options: --data-dir <dir> (default DATA_DIR or ~/.lifeos), --out <dir>
// (default <data-dir>/training/<timestamp>), --held-out <n> (default 100),
// --below-gate (write files even when the M31 adapter gate is closed).
// Prints only counts; never prints episode text.

import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { buildDataset, toJsonl } from './src/dataset.js';
import { readVault } from './src/vault-source.js';

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      vault: { type: 'string' },
      'data-dir': { type: 'string' },
      out: { type: 'string' },
      'held-out': { type: 'string' },
      'below-gate': { type: 'boolean', default: false },
    },
  });
  if (values.vault === undefined) throw new Error('--vault <vault id> is required');
  const dataDir = resolve(values['data-dir'] ?? process.env['DATA_DIR'] ?? join(homedir(), '.lifeos'));
  const nowIso = new Date().toISOString();
  const heldOut = values['held-out'] === undefined ? undefined : Number.parseInt(values['held-out'], 10);

  const records = await readVault(dataDir, values.vault);
  const dataset = buildDataset(records.episodes, records.cases, records.predictions, {
    vaultId: values.vault,
    nowIso,
    ...(heldOut !== undefined ? { heldOut } : {}),
  });
  const { gate, excluded } = dataset.manifest;
  console.log(JSON.stringify({ episodesRead: records.episodes.length, gate, excluded }, null, 2));

  if (!gate.open && !values['below-gate']) {
    console.log(
      `Adapter gate closed: ${gate.train}/${gate.minEligibleEffective} training cases, ${gate.heldOut}/${gate.heldOutRequired} held out. ` +
        'Nothing written. Re-run with --below-gate to write files for an experiment; such an adapter is never promoted.',
    );
    process.exitCode = 2;
    return;
  }
  const outDir = resolve(values.out ?? join(dataDir, 'training', nowIso.replace(/[:.]/g, '-')));
  await mkdir(outDir, { recursive: true, mode: 0o700 });
  await writeFile(join(outDir, 'train.jsonl'), toJsonl(dataset.train), { mode: 0o600 });
  await writeFile(join(outDir, 'heldout.jsonl'), toJsonl(dataset.heldOut), { mode: 0o600 });
  await writeFile(join(outDir, 'manifest.json'), JSON.stringify(dataset.manifest, null, 2), { mode: 0o600 });
  console.log(`Wrote train.jsonl (${dataset.train.length}), heldout.jsonl (${dataset.heldOut.length}) and manifest.json to ${outDir}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
