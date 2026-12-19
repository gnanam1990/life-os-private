// Turns recorded episodes into a training set and a held-out evaluation set
// for the first-choice task, under the owner's per-use permissions (M31).
//
// Rules, applied in this order; each excluded episode gets exactly one reason:
//   revoked          the owner revoked the episode
//   ineligible       health, credentials, children's records or identity documents
//   no_permission    neither the training nor the evaluation permission is on
//   case_missing     the episode's case record is not in the vault
//   no_first_choice  no first choice was recorded
//   too_few_alternatives / choice_not_in_alternatives
//   prediction_contaminated  a sealed prediction for it was leaked or late, so
//                    the first choice may have been influenced
//   duplicate_case   another episode of the same case already counts (the
//                    effective count; the latest episode of a case is kept)
// Then, in time order, the latest `heldOut` episodes that allow evaluation
// form the held-out set. Training uses only episodes that allow training and
// were created strictly before the first held-out episode, so no training
// example is later than anything it is evaluated on.

import type { Case, Episode, Prediction } from '@lifeos/contracts';
import { ADAPTER_GATE, adapterGateOpen } from '@lifeos/core';
import { assistantMessage, promptMessages, redactAmounts, TASK_REVISION, type ChatMessage, type TaskCase } from './prediction-task.js';

export type ExclusionReason =
  | 'revoked'
  | 'ineligible'
  | 'no_permission'
  | 'case_missing'
  | 'no_first_choice'
  | 'too_few_alternatives'
  | 'choice_not_in_alternatives'
  | 'prediction_contaminated'
  | 'duplicate_case'
  | 'after_held_out_boundary';

export interface TrainExample {
  id: string;
  messages: ChatMessage[];
}

// Alternatives and the label are stored exactly as the model is shown them
// (amounts redacted), so the evaluator compares strings without re-deriving.
export interface EvalExample {
  id: string;
  messages: ChatMessage[];
  alternatives: string[];
  firstChoice: string;
}

export interface DatasetManifest {
  taskRevision: string;
  createdAt: string;
  vaultId: string;
  gate: { open: boolean; minEligibleEffective: number; heldOutRequired: number; train: number; heldOut: number };
  trainEpisodeIds: string[];
  heldOutEpisodeIds: string[];
  excluded: Record<ExclusionReason, number>;
  majorityFirstChoice: string | null;
}

export interface Dataset {
  train: TrainExample[];
  heldOut: EvalExample[];
  manifest: DatasetManifest;
}

export interface BuildOptions {
  vaultId: string;
  nowIso: string;
  heldOut?: number;
}

const CONTAMINATED: ReadonlySet<Prediction['status']> = new Set(['leaked', 'late']);

function emptyCounts(): Record<ExclusionReason, number> {
  return {
    revoked: 0,
    ineligible: 0,
    no_permission: 0,
    case_missing: 0,
    no_first_choice: 0,
    too_few_alternatives: 0,
    choice_not_in_alternatives: 0,
    prediction_contaminated: 0,
    duplicate_case: 0,
    after_held_out_boundary: 0,
  };
}

function byTime(a: Episode, b: Episode): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function exclusionReason(
  episode: Episode,
  cases: ReadonlyMap<string, Case>,
  contaminated: ReadonlySet<string>,
): ExclusionReason | null {
  if (episode.revokedAt !== null) return 'revoked';
  if (!episode.eligible) return 'ineligible';
  if (!episode.permissions.training && !episode.permissions.evaluation) return 'no_permission';
  if (!cases.has(episode.caseId)) return 'case_missing';
  if (episode.firstChoice === null) return 'no_first_choice';
  if (new Set(episode.alternatives).size < 2) return 'too_few_alternatives';
  if (!episode.alternatives.includes(episode.firstChoice)) return 'choice_not_in_alternatives';
  if (contaminated.has(episode.id)) return 'prediction_contaminated';
  return null;
}

// Keeps the latest episode per case; earlier ones count as duplicates.
function dedupeByCase(sorted: readonly Episode[]): { kept: Episode[]; duplicates: number } {
  const latest = new Map<string, Episode>();
  for (const episode of sorted) latest.set(episode.caseId, episode);
  const keptIds = new Set([...latest.values()].map((e) => e.id));
  const kept = sorted.filter((e) => keptIds.has(e.id));
  return { kept, duplicates: sorted.length - kept.length };
}

function taskCaseOf(record: Case): TaskCase {
  return { template: record.template, objective: record.objective };
}

function majority(choices: readonly string[]): string | null {
  const counts = new Map<string, number>();
  for (const c of choices) counts.set(c, (counts.get(c) ?? 0) + 1);
  let best: string | null = null;
  let bestCount = 0;
  for (const [choice, count] of counts) {
    if (count > bestCount) {
      best = choice;
      bestCount = count;
    }
  }
  return best;
}

export function buildDataset(
  episodes: readonly Episode[],
  cases: readonly Case[],
  predictions: readonly Prediction[],
  options: BuildOptions,
): Dataset {
  const heldOutSize = options.heldOut ?? ADAPTER_GATE.heldOut;
  if (!Number.isInteger(heldOutSize) || heldOutSize < 0) throw new Error('heldOut must be a non-negative integer');
  const caseById = new Map(cases.filter((c) => c.vaultId === options.vaultId).map((c) => [c.id, c]));
  const contaminated = new Set(predictions.filter((p) => CONTAMINATED.has(p.status)).map((p) => p.episodeId));
  const excluded = emptyCounts();

  const usable: Episode[] = [];
  for (const episode of [...episodes].filter((e) => e.vaultId === options.vaultId).sort(byTime)) {
    const reason = exclusionReason(episode, caseById, contaminated);
    if (reason === null) usable.push(episode);
    else excluded[reason] += 1;
  }
  const { kept, duplicates } = dedupeByCase(usable);
  excluded.duplicate_case = duplicates;

  const evaluable = kept.filter((e) => e.permissions.evaluation);
  const heldOutEpisodes = heldOutSize === 0 ? [] : evaluable.slice(-heldOutSize);
  const heldOutIds = new Set(heldOutEpisodes.map((e) => e.id));
  const boundary = heldOutEpisodes[0]?.createdAt ?? null;

  const trainEpisodes: Episode[] = [];
  for (const episode of kept) {
    if (heldOutIds.has(episode.id) || !episode.permissions.training) continue;
    if (boundary !== null && episode.createdAt >= boundary) {
      excluded.after_held_out_boundary += 1;
      continue;
    }
    trainEpisodes.push(episode);
  }

  const train: TrainExample[] = trainEpisodes.map((e) => ({
    id: e.id,
    messages: [
      ...promptMessages(taskCaseOf(caseById.get(e.caseId) as Case), e.alternatives),
      { role: 'assistant', content: assistantMessage(e.firstChoice as string) },
    ],
  }));
  const heldOut: EvalExample[] = heldOutEpisodes.map((e) => ({
    id: e.id,
    messages: promptMessages(taskCaseOf(caseById.get(e.caseId) as Case), e.alternatives),
    alternatives: e.alternatives.map(redactAmounts),
    firstChoice: redactAmounts(e.firstChoice as string),
  }));

  return {
    train,
    heldOut,
    manifest: {
      taskRevision: TASK_REVISION,
      createdAt: options.nowIso,
      vaultId: options.vaultId,
      gate: {
        open: adapterGateOpen(train.length, heldOut.length),
        minEligibleEffective: ADAPTER_GATE.minEligibleEffective,
        heldOutRequired: ADAPTER_GATE.heldOut,
        train: train.length,
        heldOut: heldOut.length,
      },
      trainEpisodeIds: train.map((t) => t.id),
      heldOutEpisodeIds: heldOut.map((h) => h.id),
      excluded,
      majorityFirstChoice: majority(trainEpisodes.map((e) => redactAmounts(e.firstChoice as string))),
    },
  };
}

export function toJsonl(rows: readonly unknown[]): string {
  return rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length > 0 ? '\n' : '');
}
