import type { CoreRequest, LifeOs } from '@lifeos/app-core';
import type { ApiEnvelope } from '@lifeos/contracts';
import type { ScreenGenerator } from '@lifeos/contracts';
import { advisorStance, buildCaseDescription, challengerStance, deepScanForLeaks, mirrorStance } from '@lifeos/core';
import type { Scenario } from '@lifeos/contracts';

// The case-description pipeline wired at composition level (M16): app-core
// owns the route table, this module turns a case's stored state into the only
// payload a model may ever see — states, ids and labels, no amounts.

function fail(code: string, message: string): ApiEnvelope {
  return { success: false, data: null, error: { code, message, fields: {} }, meta: {} } as ApiEnvelope;
}

function ok(data: unknown): ApiEnvelope {
  return { success: true, data, error: null, meta: {} } as ApiEnvelope;
}

const snake = (value: string): string =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'item';

async function call(core: LifeOs, req: CoreRequest, method: string, path: string): Promise<ApiEnvelope> {
  return core.handle({ method, path, query: {}, context: req.context });
}

export async function runScreenPipeline(
  core: LifeOs,
  screenGenerator: ScreenGenerator | undefined,
  req: CoreRequest,
  caseId: string,
): Promise<ApiEnvelope> {
  if (screenGenerator === undefined) return ok({ fallback: true, reason: 'generator_unavailable' });

  const settingsRes = await call(core, req, 'GET', '/v1/settings');
  if (!settingsRes.success) return fail('INTERNAL', 'settings unavailable');
  const settings = settingsRes.data as Record<string, unknown>;
  const market = typeof settings['APP_MARKET'] === 'string' ? (settings['APP_MARKET'] as string) : null;
  if (market === null) return fail('NOT_SET_UP', 'APP_MARKET is not set in settings');
  const mirrorMin = typeof settings['MIRROR_MIN_COMPARABLE'] === 'number' ? (settings['MIRROR_MIN_COMPARABLE'] as number) : 1;

  const previewRes = await call(core, req, 'POST', `/v1/cases/${caseId}/preview`);
  if (!previewRes.success) {
    const code = (previewRes.error as { code?: string }).code ?? 'INTERNAL';
    return fail(code, (previewRes.error as { message?: string }).message ?? 'preview failed');
  }
  const scenarios = previewRes.data as readonly Scenario[];

  const caseRes = await call(core, req, 'GET', `/v1/cases/${caseId}`);
  if (!caseRes.success) return fail('NOT_FOUND', 'no such case');
  const payload = caseRes.data as {
    case: {
      id: string;
      template: string;
      objective: string;
      missing: string[];
      lockedItemIds: string[];
    };
    offers: readonly {
      id: string;
      sourceEndpoint: string;
      match: 'exact' | 'possible';
      price: { label: 'observed' | 'owner_entered' | 'estimated' | 'missing' | 'stale' };
    }[];
  };
  const theCase = payload.case;

  const scenarioOutputs = scenarios.map((s) => ({
    optionId: s.optionId,
    removedComponentIds: s.removedComponentIds,
    free: null,
    cost: null,
    remaining: s.remaining,
    state: s.state,
    withdrawnReason: s.withdrawnReason,
  }));
  const advisor = advisorStance(scenarioOutputs, theCase.lockedItemIds);
  // Missing entries are owner free text and may carry names. The model only
  // ever sees opaque tokens; the real labels stay in the vault for the UI.
  const missingTokens = theCase.missing.map((_, i) => `missing_item_${i + 1}`);
  const challenger = challengerStance({
    missing: missingTokens,
    expiringTerms: [],
    conflictingEvidence: [],
    ruleOfThumbGap: false,
  });
  const mirror = mirrorStance(
    [],
    { type: theCase.template, urgencyBand: 'unknown', priceToBudgetBand: 'unknown' },
    mirrorMin,
  );

  const description = buildCaseDescription({
    caseId: theCase.id,
    type: theCase.template as never,
    market,
    asset: { kind: 'unspecified', brand: 'unspecified', model: 'unspecified' },
    options: scenarios.map((s) => ({ id: snake(s.optionId), state: s.state })),
    offers: payload.offers.map((o) => ({
      id: o.id,
      source: snake(o.sourceEndpoint),
      match: o.match,
      label: o.price.label,
    })),
    shops: [],
    evidence: [],
    missing: missingTokens,
    locked: theCase.lockedItemIds.map((_, i) => `locked_item_${i + 1}`),
    mirrorStatus: snake(mirror.stance),
    advisorStance: snake(advisor.stance),
    challengerStance: snake(challenger.stance),
  });

  const leaks = deepScanForLeaks(description);
  if (leaks.length > 0) return fail('INTERNAL', `case description leaked fields: ${leaks.join(',')}`);

  const allowedIds = description.options.map((o) => o.id);
  const result = await screenGenerator.generate({
    caseDescription: description,
    group: 'core',
    allowedIds,
    expectedStances: { mirror: snake(mirror.stance), advisor: snake(advisor.stance), challenger: snake(challenger.stance) },
    route: 'states_only',
  });
  if (result.fallback) return ok({ fallback: true, reason: result.reason });
  return ok({ fallback: false, program: result.program, meta: result.meta });
}
