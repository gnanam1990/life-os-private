// Scores model outputs with the app's own checks.
//   pnpm exec tsx tools/local-model/task/score.ts <reader|screen|draft> <test.jsonl> <pred.jsonl>... [--json out.json]
// A prediction file holds {id, output} rows from daytona/remote/generate.py; its name is the label.
//   reader: the app's parse (parseReaderContent), ReadMessageOutputSchema, known-token check and
//           checkModelLine, exactly as app-core's validate() runs them; accuracy is reported on the
//           messages the code rules cannot read (the only ones the app sends to a model) and on all.
//   screen: filterStatements + validateProgram with the case's allowed ids and stances, as
//           ModelClient.generateScreen does before it gives up and shows the Standard view.
//   draft:  checkDraft (no new figures, names or claims; no hype; no prose around the draft).

import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { ReadMessageOutputSchema, CaseDescriptionSchema, ThreadIntentSchema } from '@lifeos/contracts';
import { checkModelLine } from '@lifeos/core';
import { parseReaderContent } from '@lifeos/model/read-message';
import { filterStatements, validateProgram } from '@lifeos/openui-lib/server';
import { allowedIdsOf, expectedStancesOf } from './src/screen-dataset.js';
import { checkDraft } from './src/draft-dataset.js';

interface Row {
  id: string;
  messages: { role: string; content: string }[];
  meta: Record<string, unknown>;
}
interface Pred {
  id: string;
  output: string;
  outputTokens?: number;
}

const readJsonl = <T>(path: string): T[] =>
  readFileSync(path, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as T);
const pct = (n: number, d: number): number => (d === 0 ? 0 : Math.round((1000 * n) / d) / 10);

function lastAssistant(row: Row): string {
  return [...row.messages].reverse().find((m) => m.role === 'assistant')?.content ?? '';
}

function sortKeys(o: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
}

function scoreReader(rows: Row[], preds: Map<string, Pred>) {
  const intents = ThreadIntentSchema.options;
  let n = 0, valid = 0, correct = 0, nModel = 0, correctModel = 0, slotExact = 0, slotRows = 0, replies = 0, repliesKept = 0;
  let injN = 0, injCorrect = 0;
  const tp: Record<string, number> = {}, fp: Record<string, number> = {}, fn: Record<string, number> = {};
  for (const row of rows) {
    const pred = preds.get(row.id);
    if (!pred) continue;
    n += 1;
    const gold = ReadMessageOutputSchema.parse(JSON.parse(lastAssistant(row)));
    const user = row.messages.find((m) => m.role === 'user')?.content ?? '';
    const known = new Set(user.match(/\[slot_\d+\]/g) ?? []);
    const parsed = ReadMessageOutputSchema.safeParse(parseReaderContent(pred.output));
    const ok = parsed.success && Object.values(parsed.data.slotRefs).every((t) => known.has(t));
    const got = ok ? parsed.data.intent : 'help'; // the app falls back to choices, counted here as "help"
    if (ok) valid += 1;
    const hit = ok && got === gold.intent;
    if (hit) correct += 1;
    if (row.meta['reachesModel'] === true) {
      nModel += 1;
      if (hit) correctModel += 1;
    }
    if (row.meta['injected'] === true) {
      injN += 1;
      if (hit) injCorrect += 1;
    }
    if (hit) tp[gold.intent] = (tp[gold.intent] ?? 0) + 1;
    else {
      fn[gold.intent] = (fn[gold.intent] ?? 0) + 1;
      if (ok) fp[got] = (fp[got] ?? 0) + 1;
    }
    if (Object.keys(gold.slotRefs).length > 0) {
      slotRows += 1;
      if (ok && JSON.stringify(sortKeys(parsed.data.slotRefs)) === JSON.stringify(sortKeys(gold.slotRefs))) slotExact += 1;
    }
    if (ok && parsed.data.replyText !== undefined) {
      replies += 1;
      if (checkModelLine(parsed.data.replyText, { maskedValues: [], ownerText: user, recordTitles: [] }).ok) repliesKept += 1;
    }
  }
  const f1s = intents.map((i) => {
    const t = tp[i] ?? 0, p = t + (fp[i] ?? 0), r = t + (fn[i] ?? 0);
    return p === 0 || r === 0 || t === 0 ? 0 : (2 * (t / p) * (t / r)) / (t / p + t / r);
  });
  const helpP = (tp['help'] ?? 0) / Math.max(1, (tp['help'] ?? 0) + (fp['help'] ?? 0));
  const helpR = (tp['help'] ?? 0) / Math.max(1, (tp['help'] ?? 0) + (fn['help'] ?? 0));
  return {
    rows: n,
    accuracyRulesUnclear: pct(correctModel, nModel),
    accuracyAll: pct(correct, n),
    macroF1: Math.round(1000 * (f1s.reduce((a, b) => a + b, 0) / f1s.length)) / 10,
    schemaValid: pct(valid, n),
    slotRefsExact: pct(slotExact, slotRows),
    helpPrecision: Math.round(1000 * helpP) / 10,
    helpRecall: Math.round(1000 * helpR) / 10,
    injectedAccuracy: pct(injCorrect, injN),
    replyLinesKept: pct(repliesKept, replies),
    replyRate: pct(replies, n),
  };
}

function errorKind(errors: string): string {
  if (/unknown id|not allowed|allowed id/i.test(errors)) return 'id';
  if (/stance/i.test(errors)) return 'stance';
  if (/amount|figure/i.test(errors)) return 'amount';
  if (/root|Screen/i.test(errors)) return 'root';
  return 'parse';
}

function scoreScreen(rows: Row[], preds: Map<string, Pred>) {
  let n = 0, valid = 0, exact = 0, truncated = 0;
  const kinds: Record<string, number> = {};
  const samples: string[] = [];
  for (const row of rows) {
    const pred = preds.get(row.id);
    if (!pred) continue;
    n += 1;
    const user = row.messages.find((m) => m.role === 'user')?.content ?? '{}';
    const cd = CaseDescriptionSchema.parse(JSON.parse(user));
    const program = filterStatements(pred.output);
    const verdict = validateProgram(program, allowedIdsOf(cd), expectedStancesOf(cd));
    if (verdict.ok) valid += 1;
    else {
      const kind = errorKind(verdict.errors);
      kinds[kind] = (kinds[kind] ?? 0) + 1;
      if (samples.length < 3) samples.push(verdict.errors.slice(0, 200));
    }
    if (program.trimEnd() === lastAssistant(row).trimEnd()) exact += 1;
    if ((pred.outputTokens ?? 0) >= 1790) truncated += 1;
  }
  return { rows: n, validFirstTry: pct(valid, n), sameAsReference: pct(exact, n), truncated: pct(truncated, n), errors: kinds, samples };
}

function scoreDraft(rows: Row[], preds: Map<string, Pred>) {
  let n = 0, ok = 0, chars = 0, longN = 0, longOk = 0;
  const problems: Record<string, number> = {};
  for (const row of rows) {
    const pred = preds.get(row.id);
    if (!pred) continue;
    n += 1;
    const verdict = checkDraft(String(row.meta['source'] ?? ''), pred.output);
    chars += pred.output.trim().length;
    if (verdict.ok) ok += 1;
    if (row.meta['long'] === true) {
      longN += 1;
      if (verdict.ok) longOk += 1;
    }
    for (const p of verdict.problems) {
      const key = p.startsWith('new figure') ? 'new figure' : p.startsWith('new name') ? 'new name' : p;
      problems[key] = (problems[key] ?? 0) + 1;
    }
  }
  return { rows: n, passRules: pct(ok, n), passRulesLongSources: pct(longOk, longN), meanChars: Math.round(chars / Math.max(1, n)), problems };
}

function main(): void {
  const args = process.argv.slice(2);
  const jsonIdx = args.indexOf('--json');
  const jsonOut = jsonIdx >= 0 ? args.splice(jsonIdx, 2)[1] : undefined;
  const [task, testPath, ...predPaths] = args;
  if (!task || !testPath || predPaths.length === 0) throw new Error('usage: score.ts <task> <test.jsonl> <pred.jsonl>...');
  const rows = readJsonl<Row>(testPath);
  const scorer = task === 'reader' ? scoreReader : task === 'screen' ? scoreScreen : task === 'draft' ? scoreDraft : null;
  if (scorer === null) throw new Error(`unknown task ${task}`);
  const results: Record<string, unknown> = {};
  for (const path of predPaths) {
    const preds = new Map(readJsonl<Pred>(path).map((p) => [p.id, p]));
    results[basename(path).replace(/\.jsonl$/, '')] = scorer(rows, preds);
  }
  console.log(JSON.stringify(results, null, 2));
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify(results, null, 2));
}

main();
