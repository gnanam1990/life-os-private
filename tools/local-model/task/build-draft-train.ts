// Turns the teacher's drafts into the "Draft a message" training set, in two steps.
//   pnpm exec tsx tools/local-model/task/build-draft-train.ts judge-input <teacher.jsonl> [dataDir]
//       writes draft.judge.jsonl: one judge prompt per draft that passes checkDraft
//   pnpm exec tsx tools/local-model/task/build-draft-train.ts build <teacher.jsonl> <judge.jsonl> [dataDir]
//       writes draft.{train,val}.jsonl from drafts that pass checkDraft and the judge said yes to
//   pnpm exec tsx tools/local-model/task/build-draft-train.ts judge-test <predictions.jsonl> <out.jsonl> [dataDir]
//       writes judge prompts for a model's drafts on draft.test.jsonl (every row, no rule filter),
//       so the judge's yes rate can be compared across models
// Each training row is the app's exact drafting prompt (draft.sources.jsonl) with the teacher's
// draft as the answer, so the student learns the rules without them being in its prompt.

import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { checkDraft, judgeMessages, type Purpose } from './src/draft-dataset.js';

interface Row {
  id: string;
  messages: { role: string; content: string }[];
  meta: { source: string; purpose: Purpose; long: boolean };
}
interface Pred {
  id: string;
  output: string;
  finish?: string;
}

const VAL_EVERY = 25;
const readJsonl = <T>(path: string): T[] =>
  readFileSync(path, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as T);
const writeJsonl = (path: string, rows: readonly unknown[]): void =>
  writeFileSync(path, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');

function passing(sources: Map<string, Row>, preds: Pred[]): { row: Row; draft: string }[] {
  const out: { row: Row; draft: string }[] = [];
  const dropped: Record<string, number> = {};
  for (const pred of preds) {
    const row = sources.get(pred.id);
    if (!row) continue;
    const draft = pred.output.trim().replace(/^"([\s\S]*)"$/, '$1');
    const problems = checkDraft(row.meta.source, draft).problems;
    if (pred.finish === 'length') problems.push('cut off');
    if (problems.length === 0) out.push({ row, draft });
    for (const p of problems) {
      const key = p.startsWith('new figure') ? 'new figure' : p.startsWith('new name') ? 'new name' : p;
      dropped[key] = (dropped[key] ?? 0) + 1;
    }
  }
  console.log(JSON.stringify({ teacher: preds.length, passRules: out.length, dropped }));
  return out;
}

function main(): void {
  const [mode, teacherPath, third, fourth] = process.argv.slice(2);
  if (mode === 'judge-test') {
    if (!teacherPath || !third) throw new Error('judge-test needs <predictions.jsonl> <out.jsonl>');
    const dir = fourth ?? join(homedir(), '.lifeos', 'task-models', 'data');
    const tests = new Map(readJsonl<Row>(join(dir, 'draft.test.jsonl')).map((r) => [r.id, r]));
    const rows = readJsonl<Pred>(teacherPath).flatMap((pred) => {
      const row = tests.get(pred.id);
      return row ? [{ id: row.id, messages: judgeMessages(row.meta.purpose, row.meta.source, pred.output.trim()), meta: { task: 'judge' } }] : [];
    });
    writeJsonl(third, rows);
    console.log(JSON.stringify({ judgeRows: rows.length }));
    return;
  }
  if ((mode !== 'judge-input' && mode !== 'build') || !teacherPath) {
    throw new Error('usage: build-draft-train.ts judge-input <teacher.jsonl> [dataDir] | build <teacher.jsonl> <judge.jsonl> [dataDir]');
  }
  const dataDir = (mode === 'build' ? fourth : third) ?? join(homedir(), '.lifeos', 'task-models', 'data');
  const sources = new Map(readJsonl<Row>(join(dataDir, 'draft.sources.jsonl')).map((r) => [r.id, r]));
  const ok = passing(sources, readJsonl<Pred>(teacherPath));
  if (mode === 'judge-input') {
    writeJsonl(
      join(dataDir, 'draft.judge.jsonl'),
      ok.map(({ row, draft }) => ({ id: row.id, messages: judgeMessages(row.meta.purpose, row.meta.source, draft), meta: { task: 'judge' } })),
    );
    console.log(JSON.stringify({ judgeRows: ok.length }));
    return;
  }
  if (!third) throw new Error('build needs the judge predictions file');
  const verdicts = new Map(readJsonl<Pred>(third).map((p) => [p.id, p.output.trim().toLowerCase()]));
  const kept = ok
    .filter(({ row }) => verdicts.get(row.id)?.startsWith('yes') === true)
    .map(({ row, draft }) => ({ ...row, messages: [...row.messages, { role: 'assistant', content: draft }] }));
  const train = kept.filter((_, i) => i % VAL_EVERY !== 0);
  const val = kept.filter((_, i) => i % VAL_EVERY === 0);
  writeJsonl(join(dataDir, 'draft.train.jsonl'), train);
  writeJsonl(join(dataDir, 'draft.val.jsonl'), val);
  console.log(JSON.stringify({ judged: verdicts.size, kept: kept.length, train: train.length, val: val.length }));
}

main();
