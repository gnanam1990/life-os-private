import type { ApiEnvelope, Opinion, Scenario, ScreenGenerator, Watch, Workspace } from '@lifeos/contracts';
import { advisorStance, buildCaseDescription, challengerStance, deepScanForLeaks, displayStances, mirrorStance, type MirrorResult } from '@lifeos/core';
import type { CoreRequest } from '../core.js';
import { DEFAULT_MIRROR_MIN } from '../mirror.js';

// The case-description pipeline behind POST /v1/cases/{id}/screen and every board in a thread
// (TDD 8.4, CHAT-UI 3.5). It turns a case's stored state into the only payload a model may see
// (states, ids and labels, no amounts), computes the opinion stances in code and asks the
// generator for a program, which the generator validates strictly. Every host (service,
// desktop, phone) runs this same code, so a board behaves the same everywhere.

type Handle = (req: CoreRequest) => Promise<ApiEnvelope>;

interface CasePayload {
  case: { id: string; workspaceId: string; template: string; missing: string[]; lockedItemIds: string[] };
  offers: readonly { id: string; sourceEndpoint: string; match: 'exact' | 'possible'; price: { label: 'observed' | 'owner_entered' | 'estimated' | 'missing' | 'stale' } }[];
  watches: readonly Pick<Watch, 'id' | 'state'>[];
  opinions?: readonly Pick<Opinion, 'kind' | 'stance' | 'abstained' | 'comparableCount'>[];
}

const DESCRIBED_TYPES = ['repair_or_replace', 'buy_or_wait', 'renew_or_cancel', 'recover_money', 'book_or_hold', 'resolve_conflict', 'review_judgement'] as const;
type DescribedType = (typeof DESCRIBED_TYPES)[number];

function fail(code: string, message: string): ApiEnvelope {
  return { success: false, data: null, error: { code, message, fields: {} }, meta: {} } as ApiEnvelope;
}

function ok(data: unknown): ApiEnvelope {
  return { success: true, data, error: null, meta: {} } as ApiEnvelope;
}

export const snakeId = (value: string): string => value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'item';

async function call(handle: Handle, req: CoreRequest, method: string, path: string): Promise<ApiEnvelope> {
  return handle({ method, path, query: {}, context: req.context });
}

interface OptionState {
  optionId: string;
  removedComponentIds: string[];
  remaining: Scenario['remaining'];
  state: Scenario['state'];
  withdrawnReason: Scenario['withdrawnReason'];
}

/**
 * The options to compare. A template with a calculation gets its scenarios from the preview;
 * one without (renewals, money back, trips) names its two-way alternatives, every one
 * `incomplete`, because nothing has been calculated for it yet. Nothing is guessed.
 */
async function optionsFor(handle: Handle, req: CoreRequest, caseId: string, template: string): Promise<OptionState[] | ApiEnvelope> {
  const previewRes = await call(handle, req, 'POST', `/v1/cases/${caseId}/preview`);
  if (previewRes.success) {
    return (previewRes.data as readonly Scenario[]).map((s) => ({
      optionId: s.optionId, removedComponentIds: s.removedComponentIds, remaining: s.remaining, state: s.state, withdrawnReason: s.withdrawnReason,
    }));
  }
  if (previewRes.error.code !== 'NOT_SET_UP') return fail(previewRes.error.code, previewRes.error.message);
  const alternatives = template.includes('_or_') ? template.split('_or_') : [];
  return alternatives.map((optionId) => ({ optionId, removedComponentIds: [], remaining: null, state: 'incomplete' as const, withdrawnReason: null }));
}

async function workspaceRoute(handle: Handle, req: CoreRequest, workspaceId: string): Promise<Workspace['modelRoute'] | null> {
  const res = await call(handle, req, 'GET', '/v1/workspaces');
  if (!res.success || !Array.isArray(res.data)) return null;
  return (res.data as readonly Workspace[]).find((w) => w.id === workspaceId)?.modelRoute ?? null;
}

export async function runScreenPipeline(
  handle: Handle,
  screenGenerator: ScreenGenerator | undefined,
  req: CoreRequest,
  caseId: string,
): Promise<ApiEnvelope> {
  if (screenGenerator === undefined) return ok({ fallback: true, reason: 'generator_unavailable' });

  const settingsRes = await call(handle, req, 'GET', '/v1/settings');
  if (!settingsRes.success) return fail('INTERNAL', 'settings unavailable');
  const settings = settingsRes.data as Record<string, unknown>;
  const market = typeof settings['APP_MARKET'] === 'string' ? (settings['APP_MARKET'] as string) : null;
  if (market === null) return fail('NOT_SET_UP', 'APP_MARKET is not set in settings');
  const mirrorMin = typeof settings['MIRROR_MIN_COMPARABLE'] === 'number' ? (settings['MIRROR_MIN_COMPARABLE'] as number) : DEFAULT_MIRROR_MIN;

  const caseRes = await call(handle, req, 'GET', `/v1/cases/${caseId}`);
  if (!caseRes.success) return fail('NOT_FOUND', 'no such case');
  const payload = caseRes.data as CasePayload;
  const theCase = payload.case;
  if (!(DESCRIBED_TYPES as readonly string[]).includes(theCase.template)) return ok({ fallback: true, reason: 'generator_unavailable' });
  // A workspace whose route is none sends nothing to any model, not even states.
  if ((await workspaceRoute(handle, req, theCase.workspaceId)) === 'none') return ok({ fallback: true, reason: 'route_none' });

  const options = await optionsFor(handle, req, caseId, theCase.template);
  if (!Array.isArray(options)) return options;

  const scenarioOutputs = options.map((s) => ({ ...s, free: null, cost: null }));
  const advisor = advisorStance(scenarioOutputs, theCase.lockedItemIds);
  // Missing entries are owner free text and may carry names. The model only ever sees opaque
  // tokens; the real labels stay in the vault for the UI.
  const missingTokens = theCase.missing.map((_, i) => `missing_item_${i + 1}`);
  const challenger = challengerStance({ missing: missingTokens, expiringTerms: [], conflictingEvidence: [], ruleOfThumbGap: false });
  // The case payload carries the Mirror computed from the owner's confirmed past decisions
  // (app-core mirror.ts). A payload without one is treated as no history.
  const stored = (payload.opinions ?? []).find((o) => o.kind === 'mirror');
  const mirror: MirrorResult = stored !== undefined
    ? { status: stored.abstained ? 'insufficient_history' : 'ok', stance: stored.stance, comparableCount: stored.comparableCount, abstained: stored.abstained }
    : mirrorStance([], { type: theCase.template, urgencyBand: 'none', priceToBudgetBand: 'unknown' }, mirrorMin);
  const stances = displayStances({ mirror, advisor, challenger });
  const watch = payload.watches.find((w) => w.state === 'active') ?? payload.watches[0];

  const description = buildCaseDescription({
    caseId: theCase.id,
    type: theCase.template as DescribedType,
    market,
    asset: { kind: 'unspecified', brand: 'unspecified', model: 'unspecified' },
    options: options.map((s) => ({ id: snakeId(s.optionId), state: s.state })),
    ...(watch !== undefined ? { watch: { id: watch.id, state: watch.state } } : {}),
    offers: payload.offers.map((o) => ({ id: o.id, source: snakeId(o.sourceEndpoint), match: o.match, label: o.price.label })),
    shops: [],
    evidence: [],
    missing: missingTokens,
    locked: theCase.lockedItemIds.map((_, i) => `locked_item_${i + 1}`),
    mirrorStatus: stances.mirror,
    advisorStance: stances.advisor,
    challengerStance: stances.challenger,
  });

  const leaks = deepScanForLeaks(description);
  if (leaks.length > 0) return fail('INTERNAL', `case description leaked fields: ${leaks.join(',')}`);

  const result = await screenGenerator.generate({
    caseDescription: description,
    group: 'core',
    allowedIds: [theCase.id, ...description.options.map((o) => o.id)],
    expectedStances: stances,
    route: 'states_only',
  });
  if (result.fallback) return ok({ fallback: true, reason: result.reason });
  return ok({ fallback: false, program: result.program, meta: result.meta });
}
