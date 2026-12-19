import { describe, expect, it } from 'vitest';
import { CaseSchema, EpisodeSchema, PredictionSchema, type Case, type Episode, type Prediction } from '@lifeos/contracts';
import { buildDataset, exclusionReason, toJsonl } from '../src/dataset.js';
import { parseChoice, redactAmounts, SYSTEM_PROMPT, TASK_REVISION } from '../src/prediction-task.js';

const VAULT = `vault_${'A'.repeat(26)}`;
const OTHER_VAULT = `vault_${'B'.repeat(26)}`;
const WS = `ws_${'C'.repeat(26)}`;
const pad = (n: number) => String(n).padStart(26, '0');
const day = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 86_400_000).toISOString();

function makeCase(n: number, overrides: Partial<Case> = {}): Case {
  return CaseSchema.parse({
    id: `case_${pad(n)}`,
    workspaceId: WS,
    template: 'repair_or_replace',
    state: 'done',
    objective: `decision ${n}`,
    currency: 'USD',
    lockedItemIds: [],
    missing: [],
    vaultId: VAULT,
    revision: 1,
    createdAt: day(n),
    updatedAt: day(n),
    ...overrides,
  });
}

type Perms = Episode['permissions'];
const ALL: Perms = { retrieval: true, evaluation: true, training: true, export: false, action_evidence: false };

function makeEpisode(n: number, overrides: Partial<Episode> = {}): Episode {
  return EpisodeSchema.parse({
    id: `ep_${pad(n)}`,
    caseId: `case_${pad(n)}`,
    alternatives: ['repair', 'replace'],
    firstChoice: 'repair',
    finalChoice: 'replace',
    changeReason: 'price dropped',
    expectedOutcome: null,
    observedOutcome: null,
    permissions: ALL,
    eligible: true,
    revokedAt: null,
    vaultId: VAULT,
    workspaceId: WS,
    revision: 1,
    createdAt: day(n),
    updatedAt: day(n),
    ...overrides,
  });
}

function prediction(n: number, status: Prediction['status']): Prediction {
  return PredictionSchema.parse({
    id: `pred_${pad(n)}`,
    episodeId: `ep_${pad(n)}`,
    commitHash: 'a'.repeat(64),
    sealedAt: day(n),
    revealedAt: null,
    status,
    vaultId: VAULT,
    workspaceId: WS,
    revision: 1,
    createdAt: day(n),
    updatedAt: day(n),
  });
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const opts = (heldOut: number) => ({ vaultId: VAULT, nowIso: day(999), heldOut });

describe('per-use permissions and eligibility (M31)', () => {
  it('excludes revoked, ineligible and unpermitted episodes with one reason each', () => {
    const cases = range(1, 4).map((n) => makeCase(n));
    const episodes = [
      makeEpisode(1, { revokedAt: day(5) }),
      makeEpisode(2, { eligible: false }),
      makeEpisode(3, { permissions: { ...ALL, training: false, evaluation: false } }),
      makeEpisode(4),
    ];
    const ds = buildDataset(episodes, cases, [], opts(0));
    expect(ds.manifest.excluded.revoked).toBe(1);
    expect(ds.manifest.excluded.ineligible).toBe(1);
    expect(ds.manifest.excluded.no_permission).toBe(1);
    expect(ds.train.map((t) => t.id)).toEqual([`ep_${pad(4)}`]);
  });

  it('never trains on an episode whose training permission is off, even if evaluation is on', () => {
    const cases = range(1, 3).map((n) => makeCase(n));
    const episodes = [makeEpisode(1, { permissions: { ...ALL, training: false } }), makeEpisode(2), makeEpisode(3)];
    const ds = buildDataset(episodes, cases, [], opts(0));
    expect(ds.manifest.trainEpisodeIds).not.toContain(`ep_${pad(1)}`);
    expect(ds.train).toHaveLength(2);
  });

  it('never evaluates on an episode whose evaluation permission is off', () => {
    const cases = range(1, 3).map((n) => makeCase(n));
    const episodes = [makeEpisode(1), makeEpisode(2), makeEpisode(3, { permissions: { ...ALL, evaluation: false } })];
    const ds = buildDataset(episodes, cases, [], opts(1));
    expect(ds.manifest.heldOutEpisodeIds).toEqual([`ep_${pad(2)}`]);
    // Episode 3 allows training but is later than the held-out boundary.
    expect(ds.manifest.excluded.after_held_out_boundary).toBe(1);
    expect(ds.manifest.trainEpisodeIds).toEqual([`ep_${pad(1)}`]);
  });

  it('ignores records from another vault', () => {
    const ds = buildDataset([makeEpisode(1, { vaultId: OTHER_VAULT }), makeEpisode(2)], [makeCase(1), makeCase(2)], [], opts(0));
    expect(ds.train.map((t) => t.id)).toEqual([`ep_${pad(2)}`]);
  });

  it('requires a recorded first choice that is one of at least two alternatives, and the case record', () => {
    const cases = [makeCase(1), makeCase(2), makeCase(3)];
    const episodes = [
      makeEpisode(1, { firstChoice: null }),
      makeEpisode(2, { alternatives: ['repair', 'repair'] }),
      makeEpisode(3, { firstChoice: 'wait' }),
      makeEpisode(4),
    ];
    const ds = buildDataset(episodes, cases, [], opts(0));
    expect(ds.manifest.excluded).toMatchObject({
      no_first_choice: 1,
      too_few_alternatives: 1,
      choice_not_in_alternatives: 1,
      case_missing: 1,
    });
    expect(ds.train).toHaveLength(0);
  });
});

describe('sealed predictions and leakage', () => {
  it('drops episodes whose prediction leaked or came late; scored and skipped ones stay', () => {
    const cases = range(1, 4).map((n) => makeCase(n));
    const episodes = range(1, 4).map((n) => makeEpisode(n));
    const preds = [prediction(1, 'leaked'), prediction(2, 'late'), prediction(3, 'scored'), prediction(4, 'skipped')];
    const ds = buildDataset(episodes, cases, preds, opts(0));
    expect(ds.manifest.excluded.prediction_contaminated).toBe(2);
    expect(ds.manifest.trainEpisodeIds).toEqual([`ep_${pad(3)}`, `ep_${pad(4)}`]);
  });

  it('holds out the latest episodes in time order and trains only on strictly earlier ones', () => {
    const cases = range(1, 10).map((n) => makeCase(n));
    const shuffled = [7, 2, 9, 1, 5, 10, 3, 8, 4, 6].map((n) => makeEpisode(n));
    const ds = buildDataset(shuffled, cases, [], opts(3));
    expect(ds.manifest.heldOutEpisodeIds).toEqual([8, 9, 10].map((n) => `ep_${pad(n)}`));
    expect(ds.manifest.trainEpisodeIds).toEqual(range(1, 7).map((n) => `ep_${pad(n)}`));
    const trainSet = new Set(ds.manifest.trainEpisodeIds);
    expect(ds.manifest.heldOutEpisodeIds.some((id) => trainSet.has(id))).toBe(false);
  });

  it('never puts the final choice or the reason it changed into a prompt', () => {
    const ds = buildDataset([makeEpisode(1, { finalChoice: 'replace', changeReason: 'secret reason' })], [makeCase(1)], [], opts(0));
    const text = JSON.stringify(ds.train);
    expect(text).not.toContain('secret reason');
    expect(ds.train[0]?.messages.at(-1)).toEqual({ role: 'assistant', content: '{"choice":"repair"}' });
  });
});

describe('effective count and the adapter gate', () => {
  it('counts duplicate episodes of one case once and keeps the latest', () => {
    const cases = [makeCase(1)];
    const episodes = [makeEpisode(1), makeEpisode(2, { caseId: `case_${pad(1)}`, firstChoice: 'replace' })];
    const ds = buildDataset(episodes, cases, [], opts(0));
    expect(ds.manifest.excluded.duplicate_case).toBe(1);
    expect(ds.manifest.trainEpisodeIds).toEqual([`ep_${pad(2)}`]);
  });

  it('opens the gate only at 400 effective training cases and 100 held out', () => {
    const n = 500;
    const cases = range(1, n).map((i) => makeCase(i));
    const episodes = range(1, n).map((i) => makeEpisode(i));
    expect(buildDataset(episodes, cases, [], opts(100)).manifest.gate).toMatchObject({ open: true, train: 400, heldOut: 100 });
    expect(buildDataset(episodes.slice(0, 499), cases, [], opts(100)).manifest.gate.open).toBe(false);
    expect(buildDataset(episodes, cases, [], opts(99)).manifest.gate.open).toBe(false);
  });

  it('defaults to the M31 held-out size and rejects a bad one', () => {
    expect(buildDataset([], [], [], { vaultId: VAULT, nowIso: day(0) }).manifest.gate.heldOutRequired).toBe(100);
    expect(() => buildDataset([], [], [], opts(-1))).toThrow();
  });
});

describe('training format', () => {
  it('writes the task prompt, the case and alternatives, with amounts redacted', () => {
    const ds = buildDataset(
      [makeEpisode(1, { alternatives: ['repair for $120', 'replace'], firstChoice: 'repair for $120' })],
      [makeCase(1, { objective: 'washer quote 89.99 USD from the shop' })],
      [],
      opts(0),
    );
    const [system, user, answer] = ds.train[0]?.messages ?? [];
    expect(system).toEqual({ role: 'system', content: SYSTEM_PROMPT });
    expect(user?.content).toBe(
      '{"case":{"template":"repair_or_replace","objective":"washer quote [amount] from the shop"},"alternatives":["repair for [amount]","replace"]}',
    );
    expect(answer?.content).toBe('{"choice":"repair for [amount]"}');
    expect(JSON.stringify(ds)).not.toMatch(/\$120|89\.99/);
    expect(ds.manifest.taskRevision).toBe(TASK_REVISION);
    expect(ds.manifest.majorityFirstChoice).toBe('repair for [amount]');
  });

  it('stores held-out alternatives and labels as shown to the model', () => {
    const cases = [makeCase(1), makeCase(2)];
    const episodes = [makeEpisode(1), makeEpisode(2, { alternatives: ['pay £40 now', 'wait'], firstChoice: 'wait' })];
    const ds = buildDataset(episodes, cases, [], opts(1));
    expect(ds.heldOut[0]).toMatchObject({ alternatives: ['pay [amount] now', 'wait'], firstChoice: 'wait' });
    expect(ds.heldOut[0]?.messages).toHaveLength(2);
  });

  it('serialises JSONL with one row per line', () => {
    expect(toJsonl([])).toBe('');
    expect(toJsonl([{ a: 1 }, { b: 2 }])).toBe('{"a":1}\n{"b":2}\n');
  });

  it('exclusionReason returns null for a usable episode', () => {
    expect(exclusionReason(makeEpisode(1), new Map([[`case_${pad(1)}`, makeCase(1)]]), new Set())).toBeNull();
  });
});

describe('parseChoice', () => {
  const alts = ['repair', 'replace for $300'];
  it('accepts one JSON object naming an alternative, matching redacted text', () => {
    expect(parseChoice('{"choice":"repair"}', alts)).toBe('repair');
    expect(parseChoice('Sure: {"choice": "replace for [amount]"}', alts)).toBe('replace for $300');
  });
  it('rejects anything else', () => {
    for (const reply of ['', 'repair', '{"choice":"wait"}', '{"choice":1}', '{bad json}', 'null', '{"pick":"repair"}']) {
      expect(parseChoice(reply, alts)).toBeNull();
    }
  });
  it('redactAmounts covers symbols, codes and decimals', () => {
    expect(redactAmounts('₹1,200 or 15 EUR or 3.50')).toBe('[amount] or [amount] or [amount]');
  });
});
