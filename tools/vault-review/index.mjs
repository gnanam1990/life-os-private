#!/usr/bin/env node
// vault-review: runs the four fail-closed vault checks against one named vault.
// Invoke through tsx because the review exercises the TypeScript workspace sources:
// pnpm exec tsx tools/vault-review/index.mjs --vault-id <id> --workspace family --data-dir <dir>

import { appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runVaultReview } from './review.mjs';

function parseArgs(argv) {
  const args = { writeProven: true, provenPath: join(process.cwd(), 'docs', 'PROVEN.md') };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--no-write-proven') args.writeProven = false;
    else if (arg === '--vault-id') args.vaultId = argv[++i];
    else if (arg === '--workspace') args.workspace = argv[++i];
    else if (arg === '--data-dir') args.dataDir = argv[++i];
    else if (arg === '--proven-path') args.provenPath = argv[++i];
    else if (arg === '--help') args.help = true;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return args;
}

function usage() {
  return 'usage: pnpm exec tsx tools/vault-review/index.mjs --vault-id <vault_...> --workspace family|finance|health --data-dir <dir> [--no-write-proven] [--proven-path <path>]';
}

function checkSummary(result) {
  return result.checks.map((check) => `${check.name}=${check.passed ? 'pass' : 'fail'}`).join('; ');
}

async function writeProven(path, result) {
  const date = result.reviewedAt.slice(0, 10);
  const outcome = result.passed ? 'passed' : `failed (${result.failedChecks.join(', ')})`;
  const line = `| Vault review ${result.workspace} | tools/vault-review four checks on ${result.build} | ${outcome}; storage ${result.storageRung}; ${checkSummary(result)} | tools/vault-review | ${result.platform} | ${date} | M34 |\n`;
  await appendFile(path, line, 'utf8');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(`${usage()}\n`);
    return;
  }
  if (args.vaultId === undefined || args.workspace === undefined || args.dataDir === undefined) {
    throw new Error(usage());
  }
  const result = await runVaultReview({
    dataDir: args.dataDir,
    vaultId: args.vaultId,
    workspace: args.workspace,
  });
  if (args.writeProven) await writeProven(args.provenPath, result);
  const { vaultId: _vaultId, ...publicResult } = result;
  process.stdout.write(`${JSON.stringify(publicResult, null, 2)}\n`);
  if (!result.passed) process.exitCode = 1;
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
