import type { ApiEnvelope, Case, Ports } from '@lifeos/contracts';
import { CaseSchema, DecisionSchema, MoneySchema, OfferSchema, OutboundCallSchema, ScenarioSchema } from '@lifeos/contracts';
import type { ScreenCall, ScreenGenerator } from '@lifeos/contracts';
import { sha256Hex } from '@lifeos/store';
import { ulid } from '@lifeos/monid';
import { buildPurchaseScenarios, buildScenarios, labeled, type EngineInput, type LabeledMoney } from '@lifeos/core';
import { offersFromListings } from './offers.js';
import { engineInputFromRecords } from './engine-input.js';
import { captureEpisode, type EpisodeRouteDeps } from './routes/episodes.js';
import { defaultWorkspaceFor } from './default-workspace.js';
import { runScreenPipeline } from './screen/pipeline.js';
import { mirrorOpinion } from './mirror.js';
import { fail, ok, type CoreRequest, type ErrorCode, type VaultRepos } from './core-types.js';
import type { CoreOptions, LifeOs } from './core.js';

// Case routes split out of core.ts: open, read, list and patch a case, patch an offer, the
// preview, the decision, the outcome, the price lookup and the screen. Same behaviour;
// createLifeOs passes what they share.

export interface CaseRouteContext {
  ports: Ports;
  options: CoreOptions;
  reposFor: (vaultId: string) => Promise<VaultRepos | null>;
  nowIso: () => string;
  newId: (prefix: string) => string;
  moveCaseState: (repos: VaultRepos, vaultId: string, caseId: string, state: Case['state'], requestId: string) => Promise<void>;
  episodeDeps: (repos: VaultRepos) => EpisodeRouteDeps;
  handle: (req: CoreRequest) => Promise<ApiEnvelope>;
  self: () => LifeOs;
}

export function caseRoutes({ ports, options, reposFor, nowIso, newId, moveCaseState, episodeDeps, handle, self }: CaseRouteContext) {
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
        // The draft studio starts on this route, as the thread's draft card does.
        workspaceRoute: workspace?.modelRoute ?? null,
        offers,
        shops: [],
        scenarios,
        // The Mirror from the owner's own past decisions; Advisor and Challenger are computed
        // in the page from the case inputs.
        opinions: [await mirrorOpinion(repos, found, nowIso())],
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
    if (options.screen !== undefined) return options.screen(self(), req, id);
    return runScreenPipeline(handle, recordingGenerator(ports.screenGenerator, (calls) => writeScreenReceipts(repos, req, id, calls)), req, id);
  }

  // PRD US-13: every model call a board generation made is a Receipt row, ok or failed.
  async function writeScreenReceipts(repos: VaultRepos, req: CoreRequest, caseId: string, calls: readonly ScreenCall[]): Promise<void> {
    const runId = newId('run');
    for (const [i, c] of calls.entries()) {
      const row = OutboundCallSchema.safeParse({
        id: newId('call'),
        caseId,
        destination: 'model',
        provider: onDevice(c.endpoint) ? 'local_model' : 'hosted_model',
        endpoint: c.endpoint,
        ...(c.model !== undefined && c.model !== '' ? { model: c.model } : {}),
        fieldsSent: [...c.fieldsSent],
        notSent: [...c.notSent],
        at: nowIso(),
        latencyMs: Math.max(0, Math.round(c.latencyMs)),
        billedCostUsd: null,
        runId,
        purpose: 'screen',
        status: c.status,
        vaultId: req.context.vaultId,
      });
      if (row.success) await repos.receipts.create(row.data, { requestId: `${req.context.requestId}:screen-receipt:${i}` });
    }
  }

  return { createCase, getCase, listCases, patchCase, patchOffer, preview, decision, outcome, lookupPrice, screen };
}

/** Passes each generation's reported model calls to `record` before returning the result. */
function recordingGenerator(inner: ScreenGenerator | undefined, record: (calls: readonly ScreenCall[]) => Promise<void>): ScreenGenerator | undefined {
  if (inner === undefined) return undefined;
  return {
    async generate(input) {
      const result = await inner.generate(input);
      if (result.calls !== undefined && result.calls.length > 0) await record(result.calls);
      return result;
    },
  };
}

/** True for an endpoint on this device (localhost, 127.x, ::1). */
function onDevice(endpoint: string): boolean {
  try {
    const host = new URL(endpoint).hostname;
    return host === 'localhost' || host === '[::1]' || /^127\./.test(host);
  } catch {
    return false;
  }
}
