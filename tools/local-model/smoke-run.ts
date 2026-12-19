// Builds a smoke-test run directory from the hand-written decisions in
// fixtures/smoke-examples.json. They become real, schema-checked Case and
// Episode records and go through the same buildDataset() the vault exporter
// uses, so this checks the exporter and the trainer end to end.
// Run: pnpm --filter @lifeos/local-model-kit exec tsx smoke-run.ts --out <dir>
// The resulting adapter is for checking the pipeline only; delete it after.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { CaseSchema, EpisodeSchema, type Case, type Episode } from '@lifeos/contracts';
import { buildDataset, toJsonl } from './src/dataset.js';

// Zero-padded digits satisfy the ULID pattern the schemas check.
const id = (prefix: string, n: number): string => `${prefix}_${String(n).padStart(26, '0')}`;
const VAULT = `vault_${'S'.repeat(26)}`;
const WORKSPACE = `ws_${'S'.repeat(26)}`;

interface SmokeExample {
  template: Case['template'];
  objective: string;
  alternatives: string[];
  firstChoice: string;
}

function records(examples: readonly SmokeExample[]): { cases: Case[]; episodes: Episode[] } {
  const start = Date.parse('2026-01-01T00:00:00Z');
  const cases: Case[] = [];
  const episodes: Episode[] = [];
  examples.forEach((ex, i) => {
    const at = new Date(start + i * 86_400_000).toISOString();
    const caseId = id('case', i + 1);
    cases.push(
      CaseSchema.parse({
        id: caseId,
        workspaceId: WORKSPACE,
        template: ex.template,
        state: 'done',
        objective: ex.objective,
        currency: 'USD',
        lockedItemIds: [],
        missing: [],
        vaultId: VAULT,
        revision: 1,
        createdAt: at,
        updatedAt: at,
      }),
    );
    episodes.push(
      EpisodeSchema.parse({
        id: id('ep', i + 1),
        caseId,
        alternatives: ex.alternatives,
        firstChoice: ex.firstChoice,
        finalChoice: ex.firstChoice,
        changeReason: null,
        expectedOutcome: null,
        observedOutcome: null,
        permissions: { retrieval: true, evaluation: true, training: true, export: false, action_evidence: false },
        eligible: true,
        revokedAt: null,
        vaultId: VAULT,
        workspaceId: WORKSPACE,
        revision: 1,
        createdAt: at,
        updatedAt: at,
      }),
    );
  });
  return { cases, episodes };
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { out: { type: 'string' }, 'held-out': { type: 'string', default: '3' } } });
  if (values.out === undefined) throw new Error('--out <dir> is required');
  const raw = JSON.parse(await readFile(join(import.meta.dirname, 'fixtures', 'smoke-examples.json'), 'utf8')) as {
    examples: SmokeExample[];
  };
  const { cases, episodes } = records(raw.examples);
  const dataset = buildDataset(episodes, cases, [], {
    vaultId: VAULT,
    nowIso: new Date().toISOString(),
    heldOut: Number.parseInt(values['held-out'], 10),
  });
  const out = resolve(values.out);
  await mkdir(out, { recursive: true });
  await writeFile(join(out, 'train.jsonl'), toJsonl(dataset.train));
  await writeFile(join(out, 'heldout.jsonl'), toJsonl(dataset.heldOut));
  await writeFile(join(out, 'manifest.json'), JSON.stringify(dataset.manifest, null, 2));
  console.log(JSON.stringify({ out, gate: dataset.manifest.gate, excluded: dataset.manifest.excluded }, null, 2));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
