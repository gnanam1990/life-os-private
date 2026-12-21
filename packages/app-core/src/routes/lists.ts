import type {
  ApiEnvelope,
  Case,
  Decision,
  Episode,
  Grant,
  Observation,
  Quote,
  TripComponent,
  Watch,
  Workspace,
} from '@lifeos/contracts';
import type { Repository } from '@lifeos/store';
import { caseTitle } from '@lifeos/core';
import { z } from 'zod';
import type { CoreRequest, ErrorCode } from '../core.js';

// Read models for the list screens (Decisions, Watchlist, Vaults, Plans).
// Each one is built from stored records only; nothing is estimated here.

export interface ListDeps {
  cases: Repository<Case>;
  decisions: Repository<Decision>;
  episodes: Repository<Episode>;
  watches: Repository<Watch>;
  observations: Repository<Observation>;
  quotes: Repository<Quote>;
  tripComponents: Repository<TripComponent>;
  grants: Repository<Grant>;
  workspaces: Repository<Workspace>;
  countsByTable: (vaultId: string) => Promise<Record<string, number>>;
  nowIso: () => string;
  /** Writes one line to the vault's change history (the audit journal). Dates only, no case text. */
  recordChange?: (vaultId: string, summary: string) => Promise<void>;
  /** Reads the vault's plan change history, oldest first. */
  changeHistory?: (vaultId: string) => Promise<string[]>;
}

export const CHECK_IN_MOVED = 'check_in_moved';

export function checkInMovedSummary(fromDate: string, toDate: string): string {
  return `Check-in moved from ${fromDate} to ${toDate}`;
}

function ok(data: unknown, meta: Record<string, unknown> = {}): ApiEnvelope {
  return { success: true, data, error: null, meta } as ApiEnvelope;
}

function fail(code: ErrorCode, message: string): ApiEnvelope {
  return { success: false, data: null, error: { code, message, fields: {} }, meta: {} } as ApiEnvelope;
}

// A list names a case by its short title (D-case-title), never the whole first message with
// its amounts (acceptance 0.1.0).
const caseTitleOf = (c: Case | undefined): string | null => (c === undefined ? null : caseTitle(c.objective));

const byNewest = <T extends { createdAt: string }>(a: T, b: T): number => b.createdAt.localeCompare(a.createdAt);

export async function listDecisions(req: CoreRequest, deps: ListDeps): Promise<ApiEnvelope> {
  const vaultId = req.context.vaultId;
  const [decisions, cases, episodes] = await Promise.all([
    deps.decisions.findAll(vaultId),
    deps.cases.findAll(vaultId),
    deps.episodes.findAll(vaultId),
  ]);
  const caseById = new Map(cases.map((c) => [c.id, c]));
  const rows = [...decisions].sort(byNewest).map((d) => {
    const episode = episodes.find((ep) => ep.caseId === d.caseId && ep.revokedAt === null);
    return {
      ...d,
      title: caseTitleOf(caseById.get(d.caseId)) ?? d.caseId,
      firstChoice: episode?.firstChoice ?? null,
      expectedOutcome: episode?.expectedOutcome ?? null,
    };
  });
  return ok({ decisions: rows }, { total: rows.length });
}

const DecisionPatch = z.strictObject({
  isException: z.boolean().optional(),
  checkInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function patchDecision(req: CoreRequest, id: string, deps: ListDeps): Promise<ApiEnvelope> {
  const found = await deps.decisions.findById(req.context.vaultId, id);
  if (found === null) return fail('NOT_FOUND', 'no such decision');
  const parsed = DecisionPatch.safeParse(req.body ?? {});
  if (!parsed.success) return fail('VALIDATION_FAILED', 'isException must be a boolean and checkInDate a YYYY-MM-DD date');
  if (req.context.expectedRevision === undefined) return fail('VALIDATION_FAILED', 'expectedRevision is required');
  const written = await deps.decisions.update(
    {
      ...found,
      ...(parsed.data.isException !== undefined ? { isException: parsed.data.isException } : {}),
      ...(parsed.data.checkInDate !== undefined ? { checkInDate: parsed.data.checkInDate } : {}),
      updatedAt: deps.nowIso(),
    },
    { requestId: req.context.requestId, expectedRevision: req.context.expectedRevision },
  );
  if (!written.ok) return fail(written.error === 'CONFLICT_STALE_REVISION' ? 'CONFLICT_STALE_REVISION' : 'VALIDATION_FAILED', 'update rejected');
  const moved = parsed.data.checkInDate;
  if (moved !== undefined && moved !== found.checkInDate && deps.recordChange !== undefined) {
    await deps.recordChange(req.context.vaultId, checkInMovedSummary(found.checkInDate, moved));
  }
  return ok(written.value, { revision: written.value.revision });
}

export async function listWatches(req: CoreRequest, deps: ListDeps): Promise<ApiEnvelope> {
  const vaultId = req.context.vaultId;
  const [watches, observations] = await Promise.all([deps.watches.findAll(vaultId), deps.observations.findAll(vaultId)]);
  const rows = [...watches].sort(byNewest).map((w) => {
    const own = observations
      .filter((o) => o.watchId === w.id)
      .sort((a, b) => a.observedAt.localeCompare(b.observedAt));
    // Spend is summed from the stored per-check cost; it is reported in USD
    // because that is the currency the lookup provider bills in.
    const spentUsd = own.reduce((sum, o) => sum + o.costUsd, 0);
    return { ...w, observations: own, spentUsd };
  });
  return ok({ watches: rows }, { total: rows.length });
}

export async function vaultSummary(req: CoreRequest, deps: ListDeps): Promise<ApiEnvelope> {
  const vaultId = req.context.vaultId;
  const [grants, workspaces, counts] = await Promise.all([
    deps.grants.findAll(vaultId),
    deps.workspaces.findAll(vaultId),
    deps.countsByTable(vaultId),
  ]);
  const storedFields = Object.entries(counts)
    .filter(([, n]) => n > 0)
    .map(([table, n]) => `${table} (${n})`);
  const vault = {
    id: vaultId,
    name: 'This device',
    reviewPassedAt: null,
    storedFields,
    grants: grants.map((g) => ({ ...g })),
    connectors: [],
    lastSuccessfulCheck: null,
    workspaces: workspaces.map((w) => ({ id: w.id, name: w.name, template: w.template, modelRoute: w.modelRoute })),
  };
  return ok({ vaults: [vault] }, { total: 1 });
}

interface PlanCheckIn {
  decisionId: string;
  revision: number;
  text: string;
}

interface PlanItem {
  date: string;
  text: string;
  caseId: string;
  locked: boolean;
  checkIn?: PlanCheckIn;
}

// A check-in is still due only while its decision has no outcome and its case is not closed.
function openCheckIns(cases: readonly Case[], decisions: readonly Decision[]): Decision[] {
  const closed = new Set(cases.filter((c) => c.state === 'done').map((c) => c.id));
  return decisions.filter((d) => d.outcome === null && !closed.has(d.caseId));
}

function datedItems(cases: readonly Case[], quotes: readonly Quote[], trip: readonly TripComponent[], decisions: readonly Decision[], watches: readonly Watch[]): PlanItem[] {
  const title = new Map(cases.map((c) => [c.id, caseTitle(c.objective)]));
  const name = (caseId: string) => title.get(caseId) ?? caseId;
  return [
    ...quotes.map((q) => ({ date: q.validUntil.slice(0, 10), text: `Repair quote ends: ${name(q.caseId)}`, caseId: q.caseId, locked: false })),
    ...trip
      .filter((t) => t.refundableUntil !== null)
      .map((t) => ({ date: (t.refundableUntil as string).slice(0, 10), text: `Refund window ends: ${t.name}`, caseId: t.caseId, locked: t.locked })),
    ...openCheckIns(cases, decisions).map((d) => {
      const text = `Check-in: ${name(d.caseId)}`;
      return { date: d.checkInDate, text, caseId: d.caseId, locked: false, checkIn: { decisionId: d.id, revision: d.revision, text } };
    }),
    ...watches
      .filter((w) => w.state === 'active' || w.state === 'paused')
      .map((w) => ({ date: w.limits.endDate, text: `Watch ends: ${w.subject.modelNumber}`, caseId: w.caseId, locked: false })),
  ];
}

export async function listPlans(req: CoreRequest, deps: ListDeps): Promise<ApiEnvelope> {
  const vaultId = req.context.vaultId;
  const [cases, quotes, trip, decisions, watches] = await Promise.all([
    deps.cases.findAll(vaultId),
    deps.quotes.findAll(vaultId),
    deps.tripComponents.findAll(vaultId),
    deps.decisions.findAll(vaultId),
    deps.watches.findAll(vaultId),
  ]);
  const byDate = new Map<string, PlanItem[]>();
  for (const item of datedItems(cases, quotes, trip, decisions, watches)) {
    byDate.set(item.date, [...(byDate.get(item.date) ?? []), item]);
  }
  const days = [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => {
      const caseCount = new Set(items.map((i) => i.caseId)).size;
      return {
        id: `day_${date}`,
        date,
        label: date,
        locked: items.some((i) => i.locked),
        items: items.map((i) => i.text),
        checkIns: items.flatMap((i) => (i.checkIn === undefined ? [] : [i.checkIn])),
        conflictMarkers: caseCount > 1 ? [`${caseCount} cases have a deadline on this day`] : [],
      };
    });
  const changeHistory = deps.changeHistory === undefined ? [] : await deps.changeHistory(vaultId);
  return ok({ days, changeHistory }, { total: days.length });
}
