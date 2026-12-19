// Writes the train, validation and test files for the three Life OS agents.
//   pnpm exec tsx tools/local-model/task/build-datasets.ts [outDir]
// Output (default %USERPROFILE%/.lifeos/task-models/data), one JSON object per line:
//   reader.{train,val,test}.jsonl   {id, messages, meta}
//   screen.{train,val,test}.jsonl   {id, messages, meta}
//   draft.sources.jsonl             sources for the teacher to draft (train side)
//   draft.test.jsonl                held-out sources, scored against Gemma 4 12B
//   stats.json

import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createRng } from './src/rng.js';
import { buildOodRows, buildReaderSplits, buildTrainOnly, READER_TASK_REVISION } from './src/reader-dataset.js';
import { MIXED_TEMPLATES } from './src/reader-mixed.js';
import { READER_OOD } from './src/reader-ood.js';
import { buildScreenExample, SCREEN_TASK_REVISION } from './src/screen-dataset.js';
import { buildDraftSource, draftMessages, teacherMessages, DRAFT_TASK_REVISION } from './src/draft-dataset.js';

const SEED = 20261219;
const READER_PER_TEMPLATE = 160;
const SCREEN_TRAIN = 6000;
const SCREEN_VAL = 200;
const SCREEN_TEST = 300;
const DRAFT_SOURCES = 4500;
const DRAFT_TEST = 200;

const outDir = process.argv[2] ?? join(homedir(), '.lifeos', 'task-models', 'data');
mkdirSync(outDir, { recursive: true });

function write(name: string, rows: readonly unknown[]): number {
  writeFileSync(join(outDir, name), rows.map((row) => JSON.stringify(row)).join('\n') + '\n');
  return rows.length;
}

function countBy<T>(rows: readonly T[], key: (row: T) => string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const row of rows) out[key(row)] = (out[key(row)] ?? 0) + 1;
  return out;
}

// Read a message
const readerBase = buildReaderSplits(createRng(SEED), READER_PER_TEMPLATE);
// Round 2: mixed-language phrasings, train-only and on their own seed so val and test are unchanged.
const readerSeen = new Set([...readerBase.train, ...readerBase.val, ...readerBase.test].map((ex) => ex.messages[1]?.content ?? ''));
const readerMixed = buildTrainOnly(MIXED_TEMPLATES, createRng(SEED + 5), Math.ceil(READER_PER_TEMPLATE / 2), readerSeen, 1_000_000);
const reader = { ...readerBase, train: [...readerBase.train, ...readerMixed] };
const readerRow = (ex: (typeof reader.train)[number]) => ({
  id: ex.id,
  messages: ex.messages,
  meta: { task: 'reader', templateId: ex.templateId, intent: ex.intent, reachesModel: ex.reachesModel, injected: ex.injected },
});

// Compose a screen: test cases come from a separate seed so no case repeats across splits.
const screenRng = createRng(SEED + 1);
const screenTrain = Array.from({ length: SCREEN_TRAIN }, (_, i) => buildScreenExample(screenRng, i));
const screenVal = Array.from({ length: SCREEN_VAL }, (_, i) => buildScreenExample(screenRng, SCREEN_TRAIN + i));
const screenTestRng = createRng(SEED + 2);
const screenTest: ReturnType<typeof buildScreenExample>[] = [];
for (let i = 0; screenTest.length < SCREEN_TEST; i += 1) {
  const ex = buildScreenExample(screenTestRng, 100_000 + i);
  if (!ex.retry) screenTest.push(ex);
}
const screenRow = (ex: (typeof screenTrain)[number]) => ({
  id: ex.id,
  messages: ex.messages,
  meta: { task: 'screen', caseType: ex.caseType, rich: ex.rich, retry: ex.retry },
});

// Draft a message
const draftRng = createRng(SEED + 3);
const draftSources = Array.from({ length: DRAFT_SOURCES }, (_, i) => buildDraftSource(draftRng, i));
const draftTestRng = createRng(SEED + 4);
const draftTest = Array.from({ length: DRAFT_TEST }, (_, i) => buildDraftSource(draftTestRng, 900_000 + i));
const draftRow = (src: (typeof draftSources)[number]) => ({
  id: src.id,
  messages: draftMessages(src),
  meta: { task: 'draft', purpose: src.purpose, long: src.long, source: src.source },
});

const stats = {
  seed: SEED,
  revisions: { reader: READER_TASK_REVISION, screen: SCREEN_TASK_REVISION, draft: DRAFT_TASK_REVISION },
  reader: {
    train: write('reader.train.jsonl', reader.train.map(readerRow)),
    val: write('reader.val.jsonl', reader.val.map(readerRow)),
    test: write('reader.test.jsonl', reader.test.map(readerRow)),
    testReachesModel: reader.test.filter((ex) => ex.reachesModel).length,
    mixedTrain: readerMixed.length,
    ood: write('reader.ood.jsonl', buildOodRows(READER_OOD).map(readerRow)),
    trainByIntent: countBy(reader.train, (ex) => ex.intent),
  },
  screen: {
    train: write('screen.train.jsonl', screenTrain.map(screenRow)),
    val: write('screen.val.jsonl', screenVal.map(screenRow)),
    test: write('screen.test.jsonl', screenTest.map(screenRow)),
    trainRetry: screenTrain.filter((ex) => ex.retry).length,
    testByType: countBy(screenTest, (ex) => ex.caseType),
  },
  draft: {
    sources: write('draft.sources.jsonl', draftSources.map(draftRow)),
    teacher: write('draft.teacher.jsonl', draftSources.map((src) => ({ ...draftRow(src), messages: teacherMessages(src) }))),
    test: write('draft.test.jsonl', draftTest.map(draftRow)),
    long: draftSources.filter((s) => s.long).length,
    byPurpose: countBy(draftSources, (s) => s.purpose),
  },
};
writeFileSync(join(outDir, 'stats.json'), JSON.stringify(stats, null, 2));
console.log(JSON.stringify({ outDir, ...stats, reader: { ...stats.reader, trainByIntent: undefined } }, null, 2));
