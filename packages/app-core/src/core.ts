import type {
  ApiEnvelope,
  Case,
  Decision,
  Offer,
  Ports,
  Quote,
  Scenario,

  TripComponent,
  Envelope,
  ThreadStreamFrame,
} from '@lifeos/contracts';
import {
  CaseSchema,
  GrantSchema,
  ObservationSchema,
  WatchSchema,
  WorkspaceSchema,
  ActionSchema,
  EpisodeSchema,
  DecisionSchema,
  OfferSchema,
  OutboundCallSchema,
  MoneySchema,
  QuoteSchema,
  ScenarioSchema,
  SettingsSchema,
  TripComponentSchema,
  EnvelopeSchema,
} from '@lifeos/contracts';
import { openVault, Repository, ThreadStore, allocationsForObligation, entriesForVault, insertAllocation, insertEntry, ledgerMigrations, sha256Hex, threadMigrations, type OpenedVault } from '@lifeos/store';
import { ThreadBus } from './threads/bus.js';
import { ThreadService, type StreamError, type StreamHandle } from './threads/service.js';
import { ulid } from '@lifeos/monid';
import { offersFromListings } from './offers.js';
import { allocate, buildPurchaseScenarios, buildScenarios, labeled, type EngineInput, type LabeledMoney } from '@lifeos/core';
import { engineInputFromRecords } from './engine-input.js';
import { findRecurring } from './workspaces/subscriptions/service.js';
import { parseStatementCsv } from '@lifeos/importers';
import { checkWatch, createWatch, patchWatch, type WatchRouteDeps } from './routes/watches.js';
import { createWorkspace, listWorkspaces, type WorkspaceRouteDeps } from './routes/workspaces.js';
import { createGrant, deleteGrant, type GrantRouteDeps } from './routes/grants.js';
import { approveAction, handoffAction, prepareAction, rejectAction, type ActionRouteDeps } from './routes/actions.js';
import { engageLock, exportBackup, importBackup, lockBlocks, type PanicLockState, appendEntry, verifyChain, type JournalEntry, type BackupFile } from '@lifeos/core';
import { captureEpisode, finalChoice, firstChoice, listEpisodes, patchMemoryEpisode, revokeMemoryEpisode, type EpisodeRouteDeps } from './routes/episodes.js';
import { addOwnerOffer, addTripComponent, patchTripComponent, putEnvelope, putQuote, type CaseInputDeps } from './routes/case-inputs.js';
import { listDecisions, listPlans, listWatches, patchDecision, vaultSummary, type ListDeps } from './routes/lists.js';
import { answerQuestion, createDraft, DocumentReadingSchema, importFile, type DocumentDeps, type DocumentReading } from './routes/documents.js';
import { scorecardResponse } from './routes/scorecard.js';
import { defaultWorkspaceFor } from './default-workspace.js';

export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'CONFLICT_STALE_REVISION'
  | 'NOT_FOUND'
  | 'SCOPE_DENIED'
  | 'NOT_SET_UP'
  | 'SOURCE_UNAVAILABLE'
  | 'RATE_LIMITED'
  | 'COST_CAP_EXCEEDED'
  | 'CURRENCY_MISMATCH'
  | 'MODEL_ROUTE_NONE'
  | 'LOCKED'
  | 'APPROVAL_INVALID'
  | 'INTERNAL';

export interface CoreRequest {
  method: string;
  path: string;
  body?: unknown;
  query?: Record<string, string>;
  context: {
    actorId: string;
    vaultId: string;
    workspaceId?: string;
    requestId: string;
    expectedRevision?: number;
  };
}

function withQueryFromPath(req: CoreRequest): CoreRequest {
  const mark = req.path.indexOf('?');
  if (mark < 0) return req;
  const query: Record<string, string> = { ...(req.query ?? {}) };
  for (const [k, v] of new URLSearchParams(req.path.slice(mark + 1))) query[k] = v;
  return { ...req, path: req.path.slice(0, mark), query };
}

// Hosts without a revision header (the in-process and IPC transports) send
// the expected revision as `?expectedRevision=n`. A header value wins.
function withRevisionFromQuery(req: CoreRequest): CoreRequest {
  if (req.context.expectedRevision !== undefined) return req;
  const raw = req.query?.['expectedRevision'];
  if (raw === undefined || !/^[1-9]\d{0,8}$/.test(raw)) return req;
  return { ...req, context: { ...req.context, expectedRevision: Number.parseInt(raw, 10) } };
}

function ok(data: unknown, meta: Record<string, unknown> = {}): ApiEnvelope {
  return { success: true, data, error: null, meta } as ApiEnvelope;
}

function fail(code: ErrorCode, message: string): ApiEnvelope {
  return {
    success: false,
    data: null,
    error: { code, message, fields: {} },
    meta: {},
  } as ApiEnvelope;
}

export interface LifeOs {
  handle(req: CoreRequest): Promise<ApiEnvelope>;
  /**
   * Open a thread event stream (Transport.subscribe on every host). Stored frames after `cursor`
   * arrive first, then live ones; null starts from now. Call `close` on the handle to stop.
   */
  subscribe(
    context: Pick<CoreRequest['context'], 'vaultId' | 'actorId' | 'workspaceId'>,
    threadId: string,
    cursor: string | null,
    onFrame: (frame: ThreadStreamFrame) => void,
  ): Promise<{ ok: true; handle: StreamHandle } | { ok: false; error: StreamError }>;
  /** Resolves when no reply is running (hosts await it before shutdown; tests before asserting). */
  idle(): Promise<void>;
  dispose(): Promise<void>;
}

// Composition hooks a host may supply. `screen` runs the case-description pipeline for
// POST /v1/cases/{id}/screen (the service and desktop hosts pass runScreenPipeline), so replies
// in a thread get the same generated board as the screen route.
export interface CoreOptions {
  screen?: (core: LifeOs, req: CoreRequest, caseId: string) => Promise<ApiEnvelope>;
}

export type { StreamError, StreamHandle };

interface VaultRepos {
  vault: OpenedVault;
  cases: Repository<Case>;
  offers: Repository<Offer>;
  scenarios: Repository<Scenario>;
  decisions: Repository<Decision>;
  quotes: Repository<Quote>;
  envelopes: Repository<Envelope>;
  tripComponents: Repository<TripComponent>;
  receipts: Repository<import('@lifeos/contracts').OutboundCall>;
  watches: Repository<import('@lifeos/contracts').Watch>;
  observations: Repository<import('@lifeos/contracts').Observation>;
  workspaces: Repository<import('@lifeos/contracts').Workspace>;
  grants: Repository<import('@lifeos/contracts').Grant>;
  actions: Repository<import('@lifeos/contracts').Action>;
  episodes: Repository<import('@lifeos/contracts').Episode>;
  documents: Repository<DocumentReading>;
  threads: ThreadStore;
}

const MIGRATIONS = [...ledgerMigrations, ...threadMigrations];

export function createLifeOs(ports: Ports, options: CoreOptions = {}): LifeOs {
  const vaults = new Map<string, Promise<VaultRepos | null>>();
  const lockByVault = new Map<string, PanicLockState>();
  const journalByVault = new Map<string, JournalEntry[]>();

  // Vault ids become file paths: only simple ids may provision a database.
  const VAULT_ID = /^[A-Za-z0-9_-]{1,64}$/;

  async function reposFor(vaultId: string): Promise<VaultRepos | null> {
    if (!VAULT_ID.test(vaultId)) return null;
    const existing = vaults.get(vaultId);
    if (existing) return existing;
    const pending: Promise<VaultRepos | null> = (async () => {
      const keyResult = await ports.keyProvider.getVaultKey(vaultId);
      // Local-first: the first use of a vault id provisions its key on this device.
      const vaultKey = keyResult.ok ? keyResult.value : await ports.keyProvider.createVaultKey(vaultId);
      const opened = await openVault(ports.dbFactory, vaultId, vaultKey, MIGRATIONS);
      if (!opened.ok) return null;
      const { db, key } = opened.value;
      await db.execute('CREATE TABLE IF NOT EXISTS settings_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
      const lockRows = await db.query<{ v: string }>('SELECT v FROM settings_kv WHERE k = ?', ['panic_lock']);
      if (lockRows.length > 0 && lockByVault.get(vaultId) === undefined) {
        try {
          lockByVault.set(vaultId, JSON.parse(lockRows[0]?.v ?? '') as PanicLockState);
        } catch {
          // a corrupt lock row never unlocks: keep the vault locked in memory
          lockByVault.set(vaultId, engageLock(new Date().toISOString(), []));
        }
      }
      return {
        vault: opened.value,
        cases: new Repository(db, CaseSchema, 'case', key),
        offers: new Repository(db, OfferSchema, 'offer', key),
        scenarios: new Repository(db, ScenarioSchema, 'scenario', key),
        decisions: new Repository(db, DecisionSchema, 'decision', key),
        quotes: new Repository(db, QuoteSchema, 'quote', key),
        envelopes: new Repository(db, EnvelopeSchema, 'envelope', key),
        tripComponents: new Repository(db, TripComponentSchema, 'trip_component', key),
        receipts: new Repository(db, OutboundCallSchema, 'outbound_call', key),
        watches: new Repository(db, WatchSchema, 'watch', key),
        observations: new Repository(db, ObservationSchema, 'observation', key),
        workspaces: new Repository(db, WorkspaceSchema, 'workspace', key),
        grants: new Repository(db, GrantSchema, 'grant', key),
        actions: new Repository(db, ActionSchema, 'action', key),
        episodes: new Repository(db, EpisodeSchema, 'episode', key),
        documents: new Repository(db, DocumentReadingSchema, 'document_reading', key),
        threads: new ThreadStore(db, key),
      };
    })();
    vaults.set(vaultId, pending);
    return pending;
  }

  function nowIso(): string {
    return ports.clock.now().toISOString();
  }

  function newId(prefix: string): string {
    return `${prefix}_${ulid(ports.clock.now().getTime())}`;
  }

  function matchPath(pattern: string, path: string): Record<string, string> | null {
    const pp = pattern.split('/');
    const ap = path.split('/');
    if (pp.length !== ap.length) return null;
    const params: Record<string, string> = {};
    for (let i = 0; i < pp.length; i += 1) {
      const p = pp[i] as string;
      const a = ap[i] as string;
      if (p.startsWith('{') && p.endsWith('}')) params[p.slice(1, -1)] = a;
      else if (p !== a) return null;
    }
    return params;
  }

  function watchDeps(repos: VaultRepos, req: CoreRequest): WatchRouteDeps {
    return {
      watches: repos.watches,
      observations: repos.observations,
      nowIso,
      newId,
      ...(ports.lookupBroker !== undefined ? { lookupBroker: ports.lookupBroker } : {}),
      receipts: repos.receipts,
      // A crossing posts a scheduler message into the case's thread (CHAT-UI 2.1, Watch).
      onCrossing: async (watch, observation) => {
        await threads.postScheduled(
          req.context,
          watch.caseId,
          [
            { kind: 'line', origin: 'code', key: 'watch_target_met', refs: { watch: watch.id, observation: observation.id } },
            { kind: 'card', template: 'summary', cardType: 'watch_alert', ref: { kind: 'observation', id: observation.id } },
          ],
          { objectType: 'watch', objectId: watch.id },
          `thread:alert:${observation.id}`,
        );
      },
    };
  }

  // Chat threads (CHAT-UI 3). The reply pipeline re-enters `handle` for every existing route.
  const bus = new ThreadBus();
  const threads = new ThreadService({
    store: async (vaultId) => (await reposFor(vaultId))?.threads ?? null,
    call: (context, method, path, body, query) =>
      handle({ method, path, ...(body !== undefined ? { body } : {}), query: query ?? {}, context }),
    workspace: async (vaultId, id) => (await reposFor(vaultId))?.workspaces.findById(vaultId, id) ?? null,
    caseById: async (vaultId, id) => (await reposFor(vaultId))?.cases.findById(vaultId, id) ?? null,
    documentForSource: async (vaultId, sourceId) => {
      // An imported file is addressed as src_<ULID>; its reading is doc_<ULID> (same ULID).
      const match = /^src_([0-9A-HJKMNP-TV-Z]{26})$/.exec(sourceId);
      if (match === null) return null;
      return (await reposFor(vaultId))?.documents.findById(vaultId, `doc_${match[1]}`) ?? null;
    },
    writeReceipt: async (call) => {
      const repos = await reposFor(call.vaultId);
      if (!repos) throw new Error('vault unavailable for receipt write');
      const written = await repos.receipts.create(call, { requestId: `receipt:${call.id}` });
      if (!written.ok) throw new Error('receipt write rejected');
    },
    isLocked: (vaultId) => lockBlocks(lockByVault.get(vaultId) ?? null, 'outside_operation'),
    messageReader: ports.messageReader,
    bus,
    nowIso,
    newId,
  });

  function workspaceDeps(repos: VaultRepos): WorkspaceRouteDeps {
    return { workspaces: repos.workspaces, nowIso, newId };
  }

  function grantDeps(repos: VaultRepos): GrantRouteDeps {
    return {
      grants: repos.grants,
      workspacesExist: async (vaultId, ids) => {
        const all = await repos.workspaces.findAll(vaultId);
        const have = new Set(all.map((w) => w.id));
        return ids.every((id) => have.has(id));
      },
      derivedFor: async () => [],
      nowIso,
      newId,
    };
  }

  function actionDeps(repos: VaultRepos): ActionRouteDeps {
    return {
      actions: repos.actions,
      profileFor: async (actorId) =>
        // 'owner' is the local device owner every host acts as by default.
        actorId === 'owner' || actorId.startsWith('prof_')
          ? { id: actorId, displayName: 'actor', role: actorId.endsWith('_viewer') ? 'viewer' : 'owner', isChild: false }
          : null,
      nowIso,
      newId,
    };
  }

  function episodeDeps(repos: VaultRepos): EpisodeRouteDeps {
    return { episodes: repos.episodes, workspaceIsHealth: false, nowIso, newId };
  }

  async function moveCaseState(repos: VaultRepos, vaultId: string, caseId: string, state: Case['state'], requestId: string): Promise<void> {
    const current = await repos.cases.findById(vaultId, caseId);
    if (current === null || current.state === state) return;
    await repos.cases.update({ ...current, state, updatedAt: nowIso() }, { requestId, expectedRevision: current.revision });
  }

  function caseInputDeps(repos: VaultRepos): CaseInputDeps {
    return { ...repos, nowIso, newId };
  }

  function listDeps(repos: VaultRepos): ListDeps {
    return {
      ...repos,
      nowIso,
      countsByTable: async (vaultId) => {
        const tables = { cases: repos.cases, offers: repos.offers, decisions: repos.decisions, watches: repos.watches, documents: repos.documents, receipts: repos.receipts, workspaces: repos.workspaces };
        const counts: Record<string, number> = {};
        for (const [name, repo] of Object.entries(tables)) counts[name] = (await (repo as Repository<{ id: string; vaultId: string }>).findAll(vaultId)).length;
        return counts;
      },
    };
  }

  function documentDeps(repos: VaultRepos): DocumentDeps {
    return { documents: repos.documents, ocrClient: ports.ocrClient, nowIso, newId };
  }

  async function journal(vaultId: string, kind: string, summary: string): Promise<void> {
    const entries = journalByVault.get(vaultId) ?? [];
    const entry = await appendEntry(entries, { at: nowIso(), kind, summary });
    journalByVault.set(vaultId, [...entries, entry]);
  }

  async function createCase(req: CoreRequest): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const body = req.body as Record<string, unknown> | undefined;
    const template = body?.['template'];
    const objective = body?.['objective'];
    const currency = body?.['currency'];
    if (typeof template !== 'string' || typeof objective !== 'string' || typeof currency !== 'string') {
      return fail('VALIDATION_FAILED', 'template, objective and currency are required strings');
    }
    const stamp = nowIso();
    let workspaceId = req.context.workspaceId;
    if (workspaceId === undefined) {
      const ws = await defaultWorkspaceFor(template, { workspaces: repos.workspaces, vaultId: req.context.vaultId, nowIso, newId });
      if (ws === null) return fail('VALIDATION_FAILED', 'no workspace for this kind of case');
      workspaceId = ws.id;
    }
    const candidate = {
      id: newId('case'),
      workspaceId,
      template,
      state: 'open',
      objective,
      currency,
      lockedItemIds: [],
      missing: [],
      vaultId: req.context.vaultId,
      revision: 1,
      createdAt: stamp,
      updatedAt: stamp,
    };
    const parsed = CaseSchema.safeParse(candidate);
    if (!parsed.success) return fail('VALIDATION_FAILED', 'case input failed validation');
    const written = await repos.cases.create(parsed.data, { requestId: req.context.requestId });
    if (!written.ok) return fail('INTERNAL', 'write failed');
    await captureEpisode(
      req,
      written.value.workspaceId,
      episodeDeps(repos),
      // Two-way templates name their options ("repair_or_replace" â†’ repair, replace).
      { caseId: written.value.id, alternatives: template.includes('_or_') ? template.split('_or_') : [] },
      { containsHealth: false, containsCredentials: false, containsChildRecords: false, containsIdentityDocuments: false },
    );
    return ok({ caseId: written.value.id, revision: written.value.revision, missing: written.value.missing });
  }

  async function getCase(req: CoreRequest, id: string): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const found = await repos.cases.findById(req.context.vaultId, id);
    if (!found) return fail('NOT_FOUND', 'no such case');
    // The documented payload: the case with its offers, scenarios and labels.
    // Shops and opinions have no store yet; a case records them only after a lookup.
    const vaultId = req.context.vaultId;
    const own = <T extends { caseId: string | null }>(rows: readonly T[]) => rows.filter((r) => r.caseId === id);
    const offers = own(await repos.offers.findAll(vaultId));
    const scenarios = own(await repos.scenarios.findAll(vaultId));
    // The owner-entered inputs travel with the case so a page can recompute
    // the comparison in code (sliders, toggles) without another round trip.
    const envelope = await repos.envelopes.findById(vaultId, id);
    const quote = own(await repos.quotes.findAll(vaultId))[0] ?? null;
    const tripComponents = own(await repos.tripComponents.findAll(vaultId));
    const decision = own(await repos.decisions.findAll(vaultId))[0] ?? null;
    const watches = own(await repos.watches.findAll(vaultId));
    const documents = own(await repos.documents.findAll(vaultId));
    const workspace = await repos.workspaces.findById(vaultId, found.workspaceId);
    return ok(
      {
        case: found,
        workspaceName: workspace?.name ?? null,
        offers,
        shops: [],
        scenarios,
        opinions: [],
        labels: [],
        envelope,
        quote,
        tripComponents,
        decision,
        watches,
        documents,
      },
      { revision: found.revision },
    );
  }

  async function listCases(req: CoreRequest): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const all = await repos.cases.findAll(req.context.vaultId);
    const countsByState: Record<string, number> = {};
    for (const c of all) countsByState[c.state] = (countsByState[c.state] ?? 0) + 1;
    return ok({ cases: all, countsByState }, { total: all.length });
  }

  async function patchCase(req: CoreRequest, id: string): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const found = await repos.cases.findById(req.context.vaultId, id);
    if (!found) return fail('NOT_FOUND', 'no such case');
    if (req.context.expectedRevision === undefined) return fail('VALIDATION_FAILED', 'expectedRevision is required');
    const body = (req.body ?? {}) as Record<string, unknown>;
    const next = {
      ...found,
      ...Object.fromEntries(
        Object.entries(body).filter(([k]) =>
          ['state', 'objective', 'missing', 'lockedItemIds', 'template', 'currency'].includes(k),
        ),
      ),
      revision: found.revision + 1,
      updatedAt: nowIso(),
    };
    const parsed = CaseSchema.safeParse(next);
    if (!parsed.success) return fail('VALIDATION_FAILED', 'case update failed validation');
    const written = await repos.cases.update(parsed.data, {
      requestId: req.context.requestId,
      expectedRevision: req.context.expectedRevision,
    });
    if (!written.ok) return fail(written.error as ErrorCode, 'update rejected');
    return ok({ revision: written.value.revision }, { revision: written.value.revision });
  }

  async function patchOffer(req: CoreRequest, offerId: string): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const found = await repos.offers.findById(req.context.vaultId, offerId);
    if (!found) return fail('NOT_FOUND', 'no such offer');
    if (req.context.expectedRevision === undefined) return fail('VALIDATION_FAILED', 'expectedRevision is required');
    const body = (req.body ?? {}) as {
      excluded?: boolean;
      delivery?: unknown;
      installation?: unknown;
      discount?: unknown;
    };
    // The owner may enter costs a listing does not carry; they are labelled
    // owner-entered so the engine can complete the comparison honestly.
    const stamp = nowIso();
    const ownerEntered = (raw: unknown) => {
      if (raw === undefined) return undefined;
      const parsed = MoneySchema.safeParse(raw);
      if (!parsed.success) return null;
      return labeled(parsed.data, 'owner_entered', stamp);
    };
    const entries: Record<string, LabeledMoney | undefined> = {};
    for (const field of ['delivery', 'installation', 'discount'] as const) {
      const v = ownerEntered(body[field]);
      if (v === null) return fail('VALIDATION_FAILED', `${field} must be money in minor units`);
      // A negative discount raises the replacement cost; refuse it.
      if (v !== undefined && field === 'discount' && v.value !== null && v.value.amountMinor < 0) {
        return fail('VALIDATION_FAILED', 'discount must not be negative');
      }
      if (v !== undefined) entries[field] = v;
    }
    const next = {
      ...found,
      ...(body.excluded !== undefined ? { excluded: body.excluded } : {}),
      ...entries,
      revision: found.revision + 1,
      updatedAt: stamp,
    };
    const parsed = OfferSchema.safeParse(next);
    if (!parsed.success) return fail('VALIDATION_FAILED', 'offer update failed validation');
    const written = await repos.offers.update(parsed.data, {
      requestId: req.context.requestId,
      expectedRevision: req.context.expectedRevision,
    });
    if (!written.ok) return fail(written.error as ErrorCode, 'update rejected');
    return ok({ revision: written.value.revision });
  }

  async function engineInputFor(repos: VaultRepos, theCase: Case): Promise<EngineInput> {
    const vaultId = theCase.vaultId;
    return engineInputFromRecords({
      theCase,
      envelope: (await repos.envelopes.findAll(vaultId)).find((e) => e.caseId === theCase.id) ?? null,
      tripComponents: await repos.tripComponents.findAll(vaultId),
      quotes: await repos.quotes.findAll(vaultId),
      offers: await repos.offers.findAll(vaultId),
      nowIso: nowIso(),
    });
  }

  async function preview(req: CoreRequest, id: string): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const found = await repos.cases.findById(req.context.vaultId, id);
    if (!found) return fail('NOT_FOUND', 'no such case');
    if (found.template !== 'repair_or_replace' && found.template !== 'buy_or_wait') {
      return fail('NOT_SET_UP', `no calculation is implemented for template ${found.template} yet`);
    }
    const input = await engineInputFor(repos, found);
    const scenarios = found.template === 'buy_or_wait' ? buildPurchaseScenarios(input) : buildScenarios(input);
    const stamp = nowIso();
    // Scenario rows persist under a content key: a repeat preview replays the
    // same rows and a reopened case still shows its comparison.
    // `now` is volatile: the content key covers the comparison inputs, not the clock.
    const contentKey = (await sha256Hex(new TextEncoder().encode(JSON.stringify({ ...input, now: null })))).slice(0, 16);
    const out = [];
    for (const [i, s] of scenarios.entries()) {
      const candidate = {
        id: `scn_${ulid(ports.clock.now().getTime() + i)}`,
        caseId: found.id,
        optionId: s.optionId,
        removedComponentIds: s.removedComponentIds,
        remaining: s.remaining,
        state: s.state,
        withdrawnReason: s.withdrawnReason,
        vaultId: found.vaultId,
        revision: 1,
        createdAt: stamp,
        updatedAt: stamp,
      };
      const parsed = ScenarioSchema.safeParse(candidate);
      if (!parsed.success) return fail('VALIDATION_FAILED', 'scenario failed validation');
      const written = await repos.scenarios.create(parsed.data, { requestId: `preview:${found.id}:${contentKey}:${i}` });
      if (!written.ok) return fail('INTERNAL', 'scenario write failed');
      out.push(written.value);
    }
    return ok(out);
  }

  async function decision(req: CoreRequest, id: string): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const found = await repos.cases.findById(req.context.vaultId, id);
    if (!found) return fail('NOT_FOUND', 'no such case');
    const body = req.body as { choice?: unknown; reason?: unknown; checkInDate?: unknown; isException?: unknown };
    if (
      typeof body?.choice !== 'string' ||
      typeof body.reason !== 'string' ||
      typeof body.checkInDate !== 'string' ||
      typeof body.isException !== 'boolean'
    ) {
      return fail('VALIDATION_FAILED', 'choice, reason, checkInDate and isException are required');
    }
    const stamp = nowIso();
    const candidate = {
      id: newId('dec'),
      caseId: found.id,
      choice: body.choice,
      reason: body.reason,
      checkInDate: body.checkInDate,
      isException: body.isException,
      decidedAt: stamp,
      outcome: null,
      outcomeDate: null,
      vaultId: found.vaultId,
      revision: 1,
      createdAt: stamp,
      updatedAt: stamp,
    };
    const parsed = DecisionSchema.safeParse(candidate);
    if (!parsed.success) return fail('VALIDATION_FAILED', 'decision failed validation');
    const written = await repos.decisions.create(parsed.data, { requestId: req.context.requestId });
    if (!written.ok) return fail('INTERNAL', 'write failed');
    // A decided case waits for its check-in; the outcome later closes it.
    await moveCaseState(repos, found.vaultId, found.id, 'waiting', `${req.context.requestId}:case-waiting`);
    // Completing the decision completes the case's memory: the episode records
    // the final choice and the reason instead of staying blank.
    const episodes = await repos.episodes.findAll(req.context.vaultId);
    const episode = episodes.find((ep) => ep.caseId === found.id && ep.revokedAt === null);
    if (episode !== undefined) {
      const stamp2 = nowIso();
      // A different choice invalidates any outcome recorded for the old one.
      const staleOutcome = episode.finalChoice !== null && episode.finalChoice !== body.choice;
      await repos.episodes.update(
        { ...episode, finalChoice: body.choice, changeReason: body.reason, reviewDate: body.checkInDate, observedOutcome: staleOutcome ? null : episode.observedOutcome, updatedAt: stamp2 },
        { requestId: `${req.context.requestId}:episode-final`, expectedRevision: episode.revision },
      );
    }
    return ok(written.value, { revision: written.value.revision });
  }

  async function outcome(req: CoreRequest, id: string): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const body = req.body as { outcome?: unknown; outcomeDate?: unknown };
    if (typeof body?.outcome !== 'string' || typeof body.outcomeDate !== 'string') {
      return fail('VALIDATION_FAILED', 'outcome and outcomeDate are required');
    }
    const existing = (await repos.decisions.findAll(req.context.vaultId)).filter((d) => d.caseId === id)[0];
    if (!existing) return fail('NOT_FOUND', 'no decision for this case');
    if (req.context.expectedRevision === undefined) return fail('VALIDATION_FAILED', 'expectedRevision is required');
    const next = {
      ...existing,
      outcome: body.outcome,
      outcomeDate: body.outcomeDate,
      revision: existing.revision + 1,
      updatedAt: nowIso(),
    };
    const parsed = DecisionSchema.safeParse(next);
    if (!parsed.success) return fail('VALIDATION_FAILED', 'outcome failed validation');
    const written = await repos.decisions.update(parsed.data, {
      requestId: req.context.requestId,
      expectedRevision: req.context.expectedRevision,
    });
    if (!written.ok) return fail(written.error as ErrorCode, 'update rejected');
    await moveCaseState(repos, req.context.vaultId, id, 'done', `${req.context.requestId}:case-done`);
    const episodes = await repos.episodes.findAll(req.context.vaultId);
    const episode = episodes.find((ep) => ep.caseId === id && ep.revokedAt === null);
    if (episode !== undefined) {
      await repos.episodes.update(
        { ...episode, observedOutcome: body.outcome, updatedAt: nowIso() },
        { requestId: `${req.context.requestId}:episode-outcome`, expectedRevision: episode.revision },
      );
    }
    return ok(written.value, { revision: written.value.revision });
  }

  async function lookupPrice(req: CoreRequest, id: string): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const found = await repos.cases.findById(req.context.vaultId, id);
    if (!found) return fail('NOT_FOUND', 'no such case');
    if (!ports.lookupBroker) return fail('NOT_SET_UP', 'lookup broker not configured');
    const result = await ports.lookupBroker.run({
      kind: 'price',
      fields: { query: found.objective },
      maxCostUsd: 0.01,
      vaultId: req.context.vaultId,
      caseId: found.id,
      idempotencyKey: req.context.requestId,
    });
    if (result.status === 'not_set_up') return fail('NOT_SET_UP', 'monid is not set up');
    if (result.status === 'rate_limited') return fail('RATE_LIMITED', 'rate limited');
    if (result.status !== 'ok') return fail('SOURCE_UNAVAILABLE', `lookup status ${result.status}`);
    const receiptIds: string[] = result.receiptId !== undefined ? [result.receiptId] : [];
    const offers = offersFromListings(result.items, {
      caseId: found.id,
      vaultId: req.context.vaultId,
      objective: found.objective,
      currency: found.currency,
      endpointUsed: result.endpointUsed ?? 'unknown',
      runId: `run_${ulid(ports.clock.now().getTime())}`,
      now: nowIso(),
    });
    const stored = [];
    for (const [i, offer] of offers.entries()) {
      // A retry replays the original rows; return those, not the new candidate ids.
      const written = await repos.offers.create(offer, { requestId: `${req.context.requestId}:offer:${i}` });
      if (!written.ok) return fail('INTERNAL', 'offer write failed');
      stored.push(written.value);
    }
    return ok({ offers: stored, receiptIds });
  }

  async function screen(req: CoreRequest, id: string): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const found = await repos.cases.findById(req.context.vaultId, id);
    if (!found) return fail('NOT_FOUND', 'no such case');
    if (options.screen !== undefined) return options.screen(self, req, id);
    if (!ports.screenGenerator) {
      return ok({ fallback: true, reason: 'generator_unavailable' });
    }
    return fail('MODEL_ROUTE_NONE', 'no case description pipeline in this module');
  }

  async function imports(req: CoreRequest): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const body = req.body as { mime?: unknown; csvText?: unknown; mapping?: unknown; separator?: unknown } | undefined;
    if (typeof body?.csvText === 'string' && body.mapping !== undefined && (body.separator === '.' || body.separator === ',')) {
      const mapping = body.mapping as { date: string; description: string; amount: string; currency?: string };
      const result = parseStatementCsv(new TextEncoder().encode(body.csvText), mapping, body.separator);
      // Every parsed row lands in the ledger; recurring debits open renewal cases.
      // Row ids are content-derived and keyed with the vault key, so importing
      // the same statement twice replays, while a copy of the database alone
      // cannot confirm a guessed transaction. The occurrence index keeps twin
      // charges (same date, description and amount) as separate entries.
      const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
      const existingEntryIds = new Set((await entriesForVault(repos.vault.db, repos.vault.key, req.context.vaultId)).map((r) => r.id));
      const contentOccurrences = new Map<string, number>();
      let entriesWritten = 0;
      for (const row of result.rows) {
        const content = `${row.date} ${row.description} ${row.amountMinor} ${row.currency ?? ''}`;
        const occurrence = contentOccurrences.get(content) ?? 0;
        contentOccurrences.set(content, occurrence + 1);
        const textBytes = new TextEncoder().encode(`${content}#${occurrence}`);
        const material = new Uint8Array(repos.vault.key.length + textBytes.length);
        material.set(repos.vault.key, 0);
        material.set(textBytes, repos.vault.key.length);
        const digest = await sha256Hex(material);
        let entryId = 'led_';
        for (let k = 0; k < 26; k += 1) entryId += CROCKFORD[Number.parseInt(digest.slice(k * 2, k * 2 + 2), 16) % 32];
        if (existingEntryIds.has(entryId)) continue;
        await insertEntry(repos.vault.db, repos.vault.key, {
          id: entryId,
          vault_id: req.context.vaultId,
          state: 'posted',
          direction: row.amountMinor < 0 ? 'debit' : 'credit',
          at: `${row.date}T00:00:00Z`,
          has_receipt: 0,
          amount_minor: Math.abs(row.amountMinor),
          currency: row.currency ?? 'USD',
          provider_reference: null,
          merchant: row.description,
          account_id: 'imported-statement',
          transfer_pair_id: null,
        });
        entriesWritten += 1;
        existingEntryIds.add(entryId);
      }
      const recurring = findRecurring(
        result.rows
          .filter((r) => r.amountMinor < 0)
          .map((r) => ({ date: r.date, description: r.description, amountMinor: Math.abs(r.amountMinor), currency: r.currency })),
      );
      const stamp = nowIso();
      const opened: string[] = [];
      for (const [i, charge] of recurring.entries()) {
        const candidate = {
          id: newId('case'),
          workspaceId: req.context.workspaceId ?? `ws_${ulid(ports.clock.now().getTime())}`,
          template: 'renew_or_cancel',
          state: 'open',
          objective: `renewal: ${charge.merchant} ${charge.amountMinor}`,
          currency: charge.currency ?? result.rows[0]?.currency ?? 'USD',
          lockedItemIds: [],
          missing: [],
          vaultId: req.context.vaultId,
          revision: 1,
          createdAt: stamp,
          updatedAt: stamp,
        };
        const parsed = CaseSchema.safeParse(candidate);
        if (!parsed.success) continue;
        // The request id carries an index, never the merchant name.
        const written = await repos.cases.create(parsed.data, { requestId: `${req.context.requestId}:renewal:${i}` });
        if (written.ok) opened.push(written.value.id);
      }
      return ok({
        rows: result.rows.length,
        ledgerEntriesWritten: entriesWritten,
        malformed: result.malformed,
        mustConfirm: result.mustConfirm,
        renewalCasesOpened: opened,
      });
    }
    if (typeof (body as { contentBase64?: unknown } | undefined)?.contentBase64 === 'string') {
      return importFile(req, documentDeps(repos));
    }
    if (!ports.ocrClient) return fail('NOT_SET_UP', 'ocr is not set up; typed entry still works');
    return fail('VALIDATION_FAILED', 'provide csvText with mapping and separator, or attach a file for OCR');
  }

  async function ledgerList(req: CoreRequest): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const rows = await entriesForVault(repos.vault.db, repos.vault.key, req.context.vaultId);
    return ok(rows.map((r) => ({
      id: r.id,
      amount: { amountMinor: r.amount_minor, currency: r.currency },
      state: r.state,
      direction: r.direction,
      merchant: r.merchant,
      at: r.at,
    })));
  }

  async function ledgerAllocate(req: CoreRequest): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const body = req.body as { ledgerEntryId?: unknown; obligationId?: unknown; amount?: unknown } | undefined;
    const amount = body?.amount as { amountMinor?: unknown; currency?: unknown } | undefined;
    if (typeof body?.ledgerEntryId !== 'string' || typeof body.obligationId !== 'string'
        || typeof amount?.amountMinor !== 'number' || typeof amount.currency !== 'string') {
      return fail('VALIDATION_FAILED', 'ledgerEntryId, obligationId and amount are required');
    }
    const rows = await entriesForVault(repos.vault.db, repos.vault.key, req.context.vaultId);
    const credit = rows.find((r) => r.id === body.ledgerEntryId);
    if (credit === undefined) return fail('NOT_FOUND', 'ledger entry not found');
    const prior = await allocationsForObligation(repos.vault.db, repos.vault.key, req.context.vaultId, body.obligationId);
    // Earlier allocations fixed the obligation's currency: a later call in a
    // different currency would subtract the old minor units from the new one.
    const priorCredits = prior
      .map((a) => rows.find((r) => r.id === a.credit_entry_id))
      .filter((r): r is NonNullable<typeof r> => r !== undefined);
    if (priorCredits.some((r) => r.currency !== amount.currency)) {
      return fail('VALIDATION_FAILED', 'allocation currency differs from earlier allocations');
    }
    const result = allocate(
      { id: body.obligationId, due: { amountMinor: amount.amountMinor, currency: amount.currency } },
      [{
        id: credit.id,
        amount: { amountMinor: credit.amount_minor, currency: credit.currency },
        state: credit.state,
        direction: credit.direction,
        providerReference: credit.provider_reference,
        merchant: credit.merchant,
        at: credit.at,
        accountId: credit.account_id,
        transferPairId: credit.transfer_pair_id,
        hasReceipt: credit.has_receipt === 1,
      }],
      // Prior allocations count: a second credit never overfunds the obligation.
      prior.map((a) => ({ creditEntryId: a.credit_entry_id, obligationId: a.obligation_id, amountMinor: a.amount_minor })),
    );
    if (!result.ok) return fail('VALIDATION_FAILED', result.error);
    const first = result.value.allocations[0];
    if (first === undefined) return fail('VALIDATION_FAILED', 'entry is not a posted credit');
    const inserted = await insertAllocation(repos.vault.db, repos.vault.key, {
      id: `alloc_${ulid(ports.clock.now().getTime())}`,
      vault_id: req.context.vaultId,
      credit_entry_id: first.creditEntryId,
      obligation_id: first.obligationId,
      amount_minor: first.amountMinor,
    });
    if (!inserted.ok) return fail('CONFLICT_STALE_REVISION', inserted.error);
    return ok({ allocation: first, openMinor: result.value.openMinor });
  }

  async function receipts(req: CoreRequest): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const caseFilter = req.query?.['case'];
    const all = (await repos.receipts.findAll(req.context.vaultId)).filter(
      (r) => caseFilter === undefined || caseFilter === '' || (r as { caseId?: unknown }).caseId === caseFilter,
    );
    return ok(all, { total: all.length });
  }

  async function getSettings(req: CoreRequest): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    await repos.vault.db.execute('CREATE TABLE IF NOT EXISTS settings_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
    const rows = await repos.vault.db.query<{ k: string; v: string }>('SELECT k, v FROM settings_kv');
    const merged: Record<string, unknown> = {};
    for (const row of rows) {
      try {
        merged[row.k] = JSON.parse(row.v);
      } catch {
        // a corrupt row is skipped, never guessed
      }
    }
    return ok(merged, {});
  }

  async function patchSettings(req: CoreRequest): Promise<ApiEnvelope> {
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    const parsed = SettingsSchema.partial().safeParse(req.body ?? {});
    if (!parsed.success) return fail('VALIDATION_FAILED', 'settings failed validation');
    await repos.vault.db.execute(
      'CREATE TABLE IF NOT EXISTS settings_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)',
    );
    for (const [k, v] of Object.entries(parsed.data)) {
      await repos.vault.db.execute('INSERT OR REPLACE INTO settings_kv (k, v) VALUES (?, ?)', [
        k,
        JSON.stringify(v),
      ]);
    }
    return ok(parsed.data);
  }

  async function listConnections(): Promise<ApiEnvelope> {
    return ok({
      MONID_API_KEY: await ports.secretStore.has('MONID_API_KEY'),
      OPENAI_API_KEY: await ports.secretStore.has('OPENAI_API_KEY'),
      LOCAL_MODEL_API_KEY: await ports.secretStore.has('LOCAL_MODEL_API_KEY'),
    });
  }

  async function putConnection(service: string, req: CoreRequest): Promise<ApiEnvelope> {
    if (service !== 'MONID_API_KEY' && service !== 'OPENAI_API_KEY' && service !== 'LOCAL_MODEL_API_KEY') {
      return fail('VALIDATION_FAILED', 'unknown service');
    }
    const key = (req.body as Record<string, unknown> | undefined)?.['key'];
    if (typeof key !== 'string' || key.length === 0) return fail('VALIDATION_FAILED', 'key is required');
    // The key goes straight to the SecretStore. It is never logged, journaled or written to the request ID table.
    await ports.secretStore.set(service, key);
    return ok({ set: true });
  }

  async function deleteConnection(service: string): Promise<ApiEnvelope> {
    if (service !== 'MONID_API_KEY' && service !== 'OPENAI_API_KEY' && service !== 'LOCAL_MODEL_API_KEY') {
      return fail('VALIDATION_FAILED', 'unknown service');
    }
    await ports.secretStore.delete(service);
    return ok({ set: false });
  }

  // Read models and owner-entered case inputs (routes/lists.ts, case-inputs.ts,
  // documents.ts). Returns null when the request is for another route.
  async function routeLists(req: CoreRequest): Promise<ApiEnvelope | null> {
    const { method, path } = req;
    const casePath = /^\/v1\/cases\/([^/]+)\/(envelope|quote|trip-components|offers)(?:\/([^/]+))?$/.exec(path);
    const decisionPath = /^\/v1\/decisions\/([^/]+)$/.exec(path);
    const listed =
      (method === 'GET' && ['/v1/decisions', '/v1/watches', '/v1/vaults', '/v1/plans', '/v1/scorecard'].includes(path)) ||
      (method === 'PATCH' && decisionPath !== null) ||
      (method === 'POST' && path === '/v1/voice/questions') ||
      casePath !== null;
    if (!listed) return null;
    const repos = await reposFor(req.context.vaultId);
    if (!repos) return fail('LOCKED', 'vault unavailable');
    if (method === 'GET' && path === '/v1/decisions') return listDecisions(req, listDeps(repos));
    if (method === 'GET' && path === '/v1/watches') return listWatches(req, listDeps(repos));
    if (method === 'GET' && path === '/v1/vaults') return vaultSummary(req, listDeps(repos));
    if (method === 'GET' && path === '/v1/plans') return listPlans(req, listDeps(repos));
    if (method === 'GET' && path === '/v1/scorecard') return scorecardResponse(await repos.episodes.findAll(req.context.vaultId));
    if (method === 'PATCH' && decisionPath !== null) return patchDecision(req, decisionPath[1] as string, listDeps(repos));
    if (method === 'POST' && path === '/v1/voice/questions') return answerQuestion(req, documentDeps(repos));
    const [, caseId = '', part, childId] = casePath ?? [];
    const deps = caseInputDeps(repos);
    if (method === 'PUT' && part === 'envelope' && childId === undefined) return putEnvelope(req, caseId, deps);
    if (method === 'PUT' && part === 'quote' && childId === undefined) return putQuote(req, caseId, deps);
    if (method === 'POST' && part === 'trip-components' && childId === undefined) return addTripComponent(req, caseId, deps);
    if (method === 'PATCH' && part === 'trip-components' && childId !== undefined) return patchTripComponent(req, caseId, childId, deps);
    if (method === 'POST' && part === 'offers' && childId === undefined) return addOwnerOffer(req, caseId, deps);
    // PATCH /v1/cases/{id}/offers/{offerId} stays with the original handler.
    if (method === 'PATCH' && part === 'offers' && childId !== undefined) return patchOffer(req, childId);
    return fail('NOT_FOUND', 'unknown route');
  }

  async function handle(incoming: CoreRequest): Promise<ApiEnvelope> {
    // Hosts that pass the raw path (IPC, in-process) may carry a query string.
    const req = withRevisionFromQuery(withQueryFromPath(incoming));
    const { method, path } = req;
    let params: Record<string, string> | null;
    const routed = await routeLists(req);
    if (routed !== null) return routed;
    const threaded = await threads.route(req);
    if (threaded !== null) return threaded;

    if (method === 'POST' && path === '/v1/cases') return createCase(req);
    if (method === 'GET' && path === '/v1/cases') return listCases(req);
    if (method === 'GET' && path === '/v1/receipts') return receipts(req);
    if (method === 'POST' && path === '/v1/imports') return imports(req);
    if (method === 'GET' && path === '/v1/ledger') return ledgerList(req);
    if (method === 'POST' && path === '/v1/ledger/allocations') return ledgerAllocate(req);
    if (method === 'GET' && path === '/v1/settings') return getSettings(req);
    if (method === 'PATCH' && path === '/v1/settings') return patchSettings(req);
    if (method === 'GET' && path === '/v1/connections') return listConnections();
    if ((method === 'PUT' || method === 'POST') && (params = matchPath('/v1/connections/{service}', path))) {
      return putConnection(params['service'] as string, req);
    }
    if (method === 'DELETE' && (params = matchPath('/v1/connections/{service}', path))) {
      return deleteConnection(params['service'] as string);
    }
    if (method === 'GET' && (params = matchPath('/v1/cases/{id}', path))) return getCase(req, params['id'] as string);
    if (method === 'PATCH' && (params = matchPath('/v1/cases/{id}', path))) return patchCase(req, params['id'] as string);
    if (method === 'PATCH' && (params = matchPath('/v1/cases/{id}/offers/{offerId}', path))) {
      return patchOffer(req, params['offerId'] as string);
    }
    if (method === 'POST' && (params = matchPath('/v1/cases/{id}/lookups/price', path))) {
      return lookupPrice(req, params['id'] as string);
    }
    if (method === 'POST' && (params = matchPath('/v1/cases/{id}/preview', path))) return preview(req, params['id'] as string);
    if (method === 'POST' && (params = matchPath('/v1/cases/{id}/screen', path))) return screen(req, params['id'] as string);
    if (method === 'POST' && (params = matchPath('/v1/cases/{id}/decision', path))) return decision(req, params['id'] as string);
    if (method === 'POST' && (params = matchPath('/v1/cases/{id}/outcome', path))) return outcome(req, params['id'] as string);
    if (method === 'POST' && path === '/v1/workspaces') {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return createWorkspace(req, workspaceDeps(repos));
    }
    if (method === 'GET' && path === '/v1/workspaces') {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return listWorkspaces(req, workspaceDeps(repos));
    }
    if (method === 'POST') {
      // Panic lock: no new grants, no outside operations, no learning writes.
      // Lock control and backup/restore stay reachable; reads stay open.
      const lock = lockByVault.get(req.context.vaultId) ?? null;
      const lockExempt = path === '/v1/lock' || path === '/v1/unlock' || path === '/v1/backup' || path === '/v1/restore';
      if (!lockExempt && lockBlocks(lock, 'outside_operation')) {
        return fail('LOCKED', 'panic lock engaged');
      }
    }
    if (method === 'POST' && path === '/v1/drafts') {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return createDraft(req, { draftWriter: ports.draftWriter, workspaces: repos.workspaces });
    }
    if (method === 'POST' && path === '/v1/grants') {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return createGrant(req, grantDeps(repos));
    }
    if (method === 'DELETE' && (params = matchPath('/v1/grants/{id}', path))) {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return deleteGrant(req, params['id'] as string, grantDeps(repos));
    }
    if (method === 'POST' && path === '/v1/lock') {
      const lock = engageLock(nowIso(), []);
      lockByVault.set(req.context.vaultId, lock);
      const repos = await reposFor(req.context.vaultId);
      if (repos) {
        await repos.vault.db.execute('CREATE TABLE IF NOT EXISTS settings_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
        await repos.vault.db.execute('INSERT OR REPLACE INTO settings_kv (k, v) VALUES (?, ?)', ['panic_lock', JSON.stringify(lock)]);
      }
      await journal(req.context.vaultId, 'panic_lock', 'lock engaged');
      return ok({ locked: true });
    }
    if (method === 'POST' && path === '/v1/unlock') {
      const proof = (req.body as Record<string, unknown> | undefined)?.['proof'];
      if (typeof proof !== 'string' || proof.length === 0) return fail('VALIDATION_FAILED', 'local sign-in proof required');
      lockByVault.delete(req.context.vaultId);
      const reposUnlock = await reposFor(req.context.vaultId);
      if (reposUnlock) {
        await reposUnlock.vault.db.execute('CREATE TABLE IF NOT EXISTS settings_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
        await reposUnlock.vault.db.execute('DELETE FROM settings_kv WHERE k = ?', ['panic_lock']);
      }
      await journal(req.context.vaultId, 'panic_unlock', 'lock released');
      return ok({ locked: false });
    }
    if (method === 'POST' && path === '/v1/backup') {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      const vaultKey = await ports.keyProvider.getVaultKey(req.context.vaultId);
      if (!vaultKey.ok) return fail('LOCKED', 'vault key unavailable');
      const tables = {
        cases: repos.cases,
        watches: repos.watches,
        observations: repos.observations,
        grants: repos.grants,
        actions: repos.actions,
        episodes: repos.episodes,
        workspaces: repos.workspaces,
        decisions: repos.decisions,
        offers: repos.offers,
        scenarios: repos.scenarios,
        quotes: repos.quotes,
        envelopes: repos.envelopes,
        tripComponents: repos.tripComponents,
        receipts: repos.receipts,
        documents: repos.documents,
      } as const;
      const records: { table: string; value: unknown }[] = [];
      for (const [table, repo] of Object.entries(tables)) {
        for (const record of await repo.findAll(req.context.vaultId)) {
          records.push({ table, value: record });
        }
      }
      const passphrase = [...vaultKey.value].map((b) => b.toString(16).padStart(2, '0')).join('');
      const backup = await exportBackup(req.context.vaultId, records, passphrase, nowIso());
      if (!backup.ok) return fail('INTERNAL', 'backup failed');
      await journal(req.context.vaultId, 'backup', 'vault backup exported');
      const backupBase64 = btoa(JSON.stringify(backup.value));
      // The recovery key is shown once, here, and is never stored or logged.
      return ok({ backupBase64, version: backup.value.version, recoveryKey: passphrase });
    }
    if (method === 'POST' && path === '/v1/restore') {
      const body = req.body as Record<string, unknown> | undefined;
      const backupBase64 = body?.['backupBase64'];
      const recoveryKey = body?.['recoveryKey'];
      if (typeof backupBase64 !== 'string' || typeof recoveryKey !== 'string') {
        return fail('VALIDATION_FAILED', 'backupBase64 and recoveryKey are required strings');
      }
      let file: BackupFile;
      try {
        file = JSON.parse(atob(backupBase64)) as BackupFile;
      } catch {
        return fail('VALIDATION_FAILED', 'backup file unreadable');
      }
      // Owners are isolated: a backup restores only into its own vault.
      if (file.vaultId !== req.context.vaultId) return fail('SCOPE_DENIED', 'backup belongs to a different vault');
      if (!/^[0-9a-f]{64}$/.test(recoveryKey)) return fail('VALIDATION_FAILED', 'recovery key rejected');
      const imported = await importBackup(file, recoveryKey);
      if (!imported.ok) return fail('VALIDATION_FAILED', imported.error);
      // On a fresh install the vault key does not exist yet: the recovery key
      // installs it, since it is the vault key rendered hex.
      const keyBytes = new Uint8Array(recoveryKey.match(/../g)?.map((h) => Number.parseInt(h, 16)) ?? []);
      const existingKey = await ports.keyProvider.getVaultKey(req.context.vaultId);
      if (!existingKey.ok) {
        if (ports.keyProvider.importVaultKey === undefined) return fail('LOCKED', 'this host cannot import vault keys');
        try {
          await ports.keyProvider.importVaultKey(req.context.vaultId, keyBytes);
        } catch {
          return fail('CONFLICT_STALE_REVISION', 'vault already initialized with a different key');
        }
      }
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      const repoByTable: Record<string, { create: (value: never, opts: { requestId: string }) => Promise<{ ok: boolean }>; findAll: (vaultId: string) => Promise<unknown[]> }> = {
        cases: repos.cases,
        watches: repos.watches,
        observations: repos.observations,
        grants: repos.grants,
        actions: repos.actions,
        episodes: repos.episodes,
        workspaces: repos.workspaces,
        decisions: repos.decisions,
        offers: repos.offers,
        scenarios: repos.scenarios,
        quotes: repos.quotes,
        envelopes: repos.envelopes,
        tripComponents: repos.tripComponents,
        receipts: repos.receipts,
        documents: repos.documents,
      };
      // A backup never merges into a configured vault, but a retry of an
      // interrupted restore continues: existing rows identical to this backup
      // are replayed, anything else rejects.
      const backupValueById = new Map<string, unknown>();
      for (const r of imported.value.records) {
        const v = (r as { value?: { id?: unknown } }).value;
        if (typeof v?.id === 'string') backupValueById.set(v.id, v);
      }
      const stableStringify = (v: unknown): string => {
        if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
        if (v !== null && typeof v === 'object') {
          const keys = Object.keys(v as Record<string, unknown>).sort();
          return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify((v as Record<string, unknown>)[k])}`).join(',')}}`;
        }
        return JSON.stringify(v);
      };
      let foreign = false;
      for (const repo of Object.values(repoByTable)) {
        for (const row of await repo.findAll(req.context.vaultId)) {
          const rowId = (row as { id?: unknown }).id;
          const backupValue = typeof rowId === 'string' ? backupValueById.get(rowId) : undefined;
          if (backupValue === undefined || stableStringify(row) !== stableStringify(backupValue)) {
            foreign = true;
            break;
          }
        }
        if (foreign) break;
      }
      if (foreign) {
        return fail('CONFLICT_STALE_REVISION', 'restore requires an empty install');
      }
      let restored = 0;
      // Own keys only: prototype members of the lookup object never pass.
      const KNOWN_TABLES = new Set(Object.keys(repoByTable));
      for (const entry of imported.value.records) {
        const tagged = entry as { table?: string; value?: unknown };
        const repo = typeof tagged.table === 'string' && KNOWN_TABLES.has(tagged.table) ? repoByTable[tagged.table] : undefined;
        if (repo === undefined) continue;
        const written = await repo.create(tagged.value as never, { requestId: `${req.context.requestId}:${restored}` });
        if (written.ok) restored += 1;
      }
      // A backup that decrypts but restores nothing is unreadable, not empty.
      if (restored === 0 && imported.value.records.length > 0) {
        return fail('VALIDATION_FAILED', 'backup records are not tagged with their tables');
      }
      await journal(req.context.vaultId, 'restore', `restored ${restored} records`);
      return ok({ restored, revocationsAppliedFirst: true });
    }
    if (method === 'GET' && path === '/v1/audit') {
      const entries = journalByVault.get(req.context.vaultId) ?? [];
      const chain = await verifyChain(entries);
      return ok({ entries, chain });
    }
    if (method === 'POST' && (params = matchPath('/v1/decisions/{id}/first-choice', path))) {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return firstChoice(req, params['id'] as string, episodeDeps(repos));
    }
    if (method === 'POST' && (params = matchPath('/v1/decisions/{id}/final', path))) {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return finalChoice(req, params['id'] as string, episodeDeps(repos));
    }
    if (method === 'GET' && path === '/v1/memory/episodes') {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return listEpisodes(req, episodeDeps(repos));
    }
    if (method === 'PATCH' && (params = matchPath('/v1/memory/episodes/{id}', path))) {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return patchMemoryEpisode(req, params['id'] as string, episodeDeps(repos));
    }
    if (method === 'POST' && (params = matchPath('/v1/episodes/{id}/revoke', path))) {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return revokeMemoryEpisode(req, params['id'] as string, episodeDeps(repos));
    }
    if (method === 'POST' && path === '/v1/actions/prepare') {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return prepareAction(req, req.context.workspaceId ?? `ws_${'0'.repeat(25)}1`, actionDeps(repos));
    }
    if (method === 'POST' && (params = matchPath('/v1/actions/{id}/approve', path))) {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return approveAction(req, params['id'] as string, actionDeps(repos));
    }
    if (method === 'POST' && (params = matchPath('/v1/actions/{id}/reject', path))) {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return rejectAction(req, params['id'] as string, actionDeps(repos));
    }
    if (method === 'POST' && (params = matchPath('/v1/actions/{id}/handoff', path))) {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return handoffAction(req, params['id'] as string, actionDeps(repos));
    }
    if (method === 'GET' && (params = matchPath('/v1/actions/{id}', path))) {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      const found = await repos.actions.findById(req.context.vaultId, params['id'] as string);
      if (!found) return fail('NOT_FOUND', 'action not found');
      return ok(found);
    }
    if (method === 'GET' && path === '/v1/actions') {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      // The approval inbox: everything still waiting on a person.
      let all = await repos.actions.findAll(req.context.vaultId);
      const stateFilter = req.query?.['state'];
      if (typeof stateFilter === 'string' && stateFilter.length > 0) {
        if (!ActionSchema.shape.state.safeParse(stateFilter).success) {
          return fail('VALIDATION_FAILED', 'unknown action state filter');
        }
        all = all.filter((a) => a.state === stateFilter);
      }
      return ok({ actions: all, inbox: all.filter((a) => a.state === 'awaiting_approval') });
    }
    if (method === 'POST' && path === '/v1/watches') {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return createWatch(req, watchDeps(repos, req));
    }
    if (method === 'PATCH' && (params = matchPath('/v1/watches/{id}', path))) {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return patchWatch(req, params['id'] as string, watchDeps(repos, req));
    }
    if (method === 'POST' && (params = matchPath('/v1/watches/{id}/check', path))) {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return checkWatch(req, params['id'] as string, watchDeps(repos, req));
    }
    if (method === 'GET' && (params = matchPath('/v1/cases/{id}/events', path))) {
      void params;
      return ok([], { total: 0 });
    }
    return fail('NOT_FOUND', 'unknown route');
  }

  const self: LifeOs = {
    handle,
    subscribe: (context, threadId, cursor, onFrame) => threads.subscribe(context, threadId, cursor, onFrame),
    idle: () => threads.idle(),
    async dispose() {
      // A running reply writes to the vault: let it finish before the databases close.
      await threads.idle();
      for (const pending of vaults.values()) {
        const repos = await pending;
        if (repos) await repos.vault.db.close();
      }
      vaults.clear();
    },
  };
  return self;
}
