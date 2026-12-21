import type { ApiEnvelope, Case, Ports, ThreadStreamFrame } from '@lifeos/contracts';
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
  QuoteSchema,
  ScenarioSchema,
  TripComponentSchema,
  EnvelopeSchema,
} from '@lifeos/contracts';
import { openVault, Repository, ThreadStore, ledgerMigrations, threadMigrations } from '@lifeos/store';
import { ThreadBus } from './threads/bus.js';
import { ThreadService, type StreamError, type StreamHandle } from './threads/service.js';
import { ulid } from '@lifeos/monid';
import { checkWatch, createWatch, patchWatch, type WatchRouteDeps } from './routes/watches.js';
import { createWorkspace, listWorkspaces, type WorkspaceRouteDeps } from './routes/workspaces.js';
import { createGrant, deleteGrant, type GrantRouteDeps } from './routes/grants.js';
import { approveAction, handoffAction, prepareAction, rejectAction, type ActionRouteDeps } from './routes/actions.js';
import { engageLock, exportBackup, importBackup, lockBlocks, type PanicLockState, appendEntry, verifyChain, type JournalEntry, type BackupFile } from '@lifeos/core';
import { finalChoice, firstChoice, listEpisodes, patchMemoryEpisode, revokeMemoryEpisode, type EpisodeRouteDeps } from './routes/episodes.js';
import { addOwnerOffer, addTripComponent, patchTripComponent, putEnvelope, putQuote, type CaseInputDeps } from './routes/case-inputs.js';
import { CHECK_IN_MOVED, listDecisions, listPlans, listWatches, patchDecision, vaultSummary, type ListDeps } from './routes/lists.js';
import { localDate, runDueCheckIns } from './threads/check-ins.js';
import { answerQuestion, createDraft, DocumentReadingSchema, getDocument, type DocumentDeps } from './routes/documents.js';
import { scorecardResponse } from './routes/scorecard.js';
import { fail, ok, withQueryFromPath, withRevisionFromQuery, type CoreRequest, type ErrorCode, type VaultRepos } from './core-types.js';
import { vaultRoutes } from './core-vault-routes.js';
import { caseRoutes } from './core-case-routes.js';

export type { CoreRequest, ErrorCode };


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
      recordChange: (vaultId, summary) => journal(vaultId, CHECK_IN_MOVED, summary),
      changeHistory: async (vaultId) =>
        (journalByVault.get(vaultId) ?? []).filter((e) => e.kind === CHECK_IN_MOVED).map((e) => e.summary),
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

  const { createCase, getCase, listCases, patchCase, patchOffer, preview, decision, outcome, lookupPrice, screen } = caseRoutes({
    ports,
    options,
    reposFor,
    nowIso,
    newId,
    moveCaseState,
    episodeDeps,
    handle,
    self: () => self,
  });

  const { imports, ledgerList, ledgerAllocate, receipts, getSettings, patchSettings, listConnections, putConnection, deleteConnection } = vaultRoutes({
    ports,
    reposFor,
    nowIso,
    newId,
    documentDeps,
  });

  // Read models and owner-entered case inputs (routes/lists.ts, case-inputs.ts,
  // documents.ts). Returns null when the request is for another route.
  async function routeLists(req: CoreRequest): Promise<ApiEnvelope | null> {
    const { method, path } = req;
    const casePath = /^\/v1\/cases\/([^/]+)\/(envelope|quote|trip-components|offers)(?:\/([^/]+))?$/.exec(path);
    const decisionPath = /^\/v1\/decisions\/([^/]+)$/.exec(path);
    const documentPath = method === 'GET' ? /^\/v1\/documents\/([^/]+)$/.exec(path) : null;
    const listed =
      (method === 'GET' && ['/v1/decisions', '/v1/watches', '/v1/vaults', '/v1/plans', '/v1/scorecard'].includes(path)) ||
      (method === 'PATCH' && decisionPath !== null) ||
      (method === 'POST' && path === '/v1/voice/questions') ||
      documentPath !== null ||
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
    if (documentPath !== null) return getDocument(req, documentDeps(repos), documentPath[1] as string);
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
    if (method === 'POST' && path === '/v1/check-ins/run') {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return runDueCheckIns(req.context, {
        decisions: () => repos.decisions.findAll(req.context.vaultId),
        caseById: (id) => repos.cases.findById(req.context.vaultId, id),
        threads,
        today: () => localDate(ports.clock.now(), ports.clock.timezone()),
      });
    }
    if (method === 'GET' && path === '/v1/drafts/endpoints') {
      // Where a draft may go, with no keys: the preview names the endpoint before anything is sent.
      return ok(ports.draftWriter?.endpoints?.() ?? {});
    }
    if (method === 'POST' && path === '/v1/drafts') {
      const repos = await reposFor(req.context.vaultId);
      if (!repos) return fail('LOCKED', 'vault unavailable');
      return createDraft(req, { draftWriter: ports.draftWriter, workspaces: repos.workspaces, receipts: repos.receipts, nowIso, newId });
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
    if (method === 'GET' && path === '/v1/lock') {
      // Opening the vault loads a lock that was engaged before the app last closed.
      await reposFor(req.context.vaultId);
      return ok({ locked: lockBlocks(lockByVault.get(req.context.vaultId) ?? null, 'outside_operation') });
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
