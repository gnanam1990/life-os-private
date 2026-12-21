import { describe, expect, it } from 'vitest';
import type { Case, Decision } from '@lifeos/contracts';
import type { CoreRequest } from '../core.js';
import { listPlans, patchDecision, type ListDeps } from '../routes/lists.js';

// The Plans read model and the check-in date move, driven straight through the handlers with
// in-memory tables so each rule is checked on its own.

const VAULT = `vault_${'0'.repeat(25)}W`;
const NOW = '2026-12-21T00:00:00.000Z';

function caseRow(id: string, state: Case['state']): Case {
  return {
    id, state, objective: `Fridge ${id.slice(-1)} stopped cooling`, currency: 'INR', lockedItemIds: [],
    vaultId: VAULT, revision: 1, createdAt: NOW, updatedAt: NOW,
  } as unknown as Case;
}

function decisionRow(id: string, caseId: string, checkInDate: string, outcome: string | null): Decision {
  return {
    id, caseId, choice: 'repair', reason: 'cheaper', checkInDate, isException: false, decidedAt: NOW,
    outcome, outcomeDate: outcome === null ? null : '2027-01-02', vaultId: VAULT, revision: 1, createdAt: NOW, updatedAt: NOW,
  };
}

function table<T extends { id: string; revision?: number }>(rows: T[]) {
  let store = [...rows];
  return {
    findAll: async () => [...store],
    findById: async (_v: string, id: string) => store.find((r) => r.id === id) ?? null,
    update: async (row: T, opts: { expectedRevision: number }) => {
      const found = store.find((r) => r.id === row.id);
      if (found === undefined || found.revision !== opts.expectedRevision) return { ok: false as const, error: 'CONFLICT_STALE_REVISION' };
      const next = { ...row, revision: (found.revision ?? 1) + 1 };
      store = store.map((r) => (r.id === row.id ? next : r));
      return { ok: true as const, value: next };
    },
  };
}

const ID = (prefix: string, n: number) => `${prefix}_${'0'.repeat(25)}${n}`;

function deps(cases: Case[], decisions: Decision[], extra: Partial<ListDeps> = {}): ListDeps {
  const empty = table<{ id: string }>([]);
  return {
    cases: table(cases),
    decisions: table(decisions),
    episodes: empty,
    watches: empty,
    observations: empty,
    quotes: empty,
    tripComponents: empty,
    grants: empty,
    workspaces: empty,
    countsByTable: async () => ({}),
    nowIso: () => NOW,
    ...extra,
  } as unknown as ListDeps;
}

function req(body?: unknown, expectedRevision?: number): CoreRequest {
  return {
    method: 'GET', path: '/v1/plans', query: {}, ...(body !== undefined ? { body } : {}),
    context: { actorId: 'owner', vaultId: VAULT, requestId: 'rid-1', ...(expectedRevision !== undefined ? { expectedRevision } : {}) },
  } as CoreRequest;
}

type PlanDays = { days: { date: string; items: string[]; checkIns: { decisionId: string; revision: number; text: string }[] }[]; changeHistory: string[] };

describe('Plans lists only check-ins that are still open', () => {
  it('leaves out a check-in whose decision has an outcome or whose case is closed', async () => {
    const open = caseRow(ID('case', 1), 'waiting');
    const done = caseRow(ID('case', 2), 'done');
    const answered = caseRow(ID('case', 3), 'waiting');
    const d = deps(
      [open, done, answered],
      [
        decisionRow(ID('dec', 1), open.id, '2027-01-20', null),
        decisionRow(ID('dec', 2), done.id, '2027-01-21', null),
        decisionRow(ID('dec', 3), answered.id, '2027-01-22', 'Owner-reported'),
      ],
    );
    const plans = (await listPlans(req(), d)).data as PlanDays;
    expect(plans.days.map((day) => day.date)).toEqual(['2027-01-20']);
    expect(plans.days[0]?.checkIns).toEqual([{ decisionId: ID('dec', 1), revision: 1, text: 'Check-in: Fridge 1 stopped cooling' }]);
  });
});

describe('moving a check-in date records the change', () => {
  it('records the old and new date when the check-in date changes, and Plans returns it', async () => {
    const open = caseRow(ID('case', 1), 'waiting');
    const history: string[] = [];
    const d = deps([open], [decisionRow(ID('dec', 1), open.id, '2027-01-20', null)], {
      recordChange: async (_vault, summary) => void history.push(summary),
      changeHistory: async () => [...history],
    });
    const res = await patchDecision(req({ checkInDate: '2027-01-21' }, 1), ID('dec', 1), d);
    expect(res.success).toBe(true);
    expect(history).toEqual(['Check-in moved from 2027-01-20 to 2027-01-21']);
    const plans = (await listPlans(req(), d)).data as PlanDays;
    expect(plans.days.map((day) => day.date)).toEqual(['2027-01-21']);
    expect(plans.changeHistory).toEqual(['Check-in moved from 2027-01-20 to 2027-01-21']);
  });

  it('records nothing when only the exception flag changes or the write is refused', async () => {
    const open = caseRow(ID('case', 1), 'waiting');
    const history: string[] = [];
    const d = deps([open], [decisionRow(ID('dec', 1), open.id, '2027-01-20', null)], {
      recordChange: async (_vault, summary) => void history.push(summary),
    });
    await patchDecision(req({ isException: true }, 1), ID('dec', 1), d);
    const stale = await patchDecision(req({ checkInDate: '2027-01-25' }, 1), ID('dec', 1), d);
    expect(stale.success).toBe(false);
    expect(history).toEqual([]);
  });
});
