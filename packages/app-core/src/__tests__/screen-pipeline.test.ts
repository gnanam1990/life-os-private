import { describe, expect, it } from 'vitest';
import type { ApiEnvelope, CaseDescription, ScreenGenerator } from '@lifeos/contracts';
import { OPINION_STANCES } from '@lifeos/contracts';
import type { CoreRequest } from '../core.js';
import { runScreenPipeline } from '../screen/pipeline.js';

// The case-description pipeline behind every generated board (moved from the service host so
// desktop and phone run it too).

const NOW = '2026-12-19T08:00:00Z';
const CASE = 'case_01ARZ3NDEKTSV4RRFFQ69G5FAV';
const WS = 'ws_01ARZ3NDEKTSV4RRFFQ69G5FAV';

function envelope(data: unknown): ApiEnvelope {
  return { success: true, data, error: null, meta: {} } as ApiEnvelope;
}
function failure(code: string): ApiEnvelope {
  return { success: false, data: null, error: { code, message: code, fields: {} }, meta: {} } as ApiEnvelope;
}

const scenario = (optionId: string, state = 'fits') => ({
  id: 'scn_01ARZ3NDEKTSV4RRFFQ69G5FAV',
  caseId: CASE,
  optionId,
  removedComponentIds: [],
  remaining: { amountMinor: 5000, currency: 'INR' },
  state,
  withdrawnReason: null,
  vaultId: 'vault_01ARZ3NDEKTSV4RRFFQ69G5FAV',
  revision: 1,
  createdAt: NOW,
  updatedAt: NOW,
});

function casePayload(template: string, missing: string[] = ['repair quote'], opinions: unknown[] = []) {
  return {
    opinions,
    case: { id: CASE, workspaceId: WS, template, objective: 'washing machine drum broken', missing, lockedItemIds: [] },
    offers: [{ id: 'offer_01ARZ3NDEKTSV4RRFFQ69G5FAV', sourceEndpoint: 'search-products', match: 'exact', price: { label: 'observed' } }],
    watches: [],
  };
}

interface FakeOptions {
  template?: string;
  missing?: string[];
  settings?: Record<string, unknown>;
  preview?: ApiEnvelope;
  route?: string;
  opinions?: unknown[];
}

function fakeHandle(o: FakeOptions = {}) {
  return async (req: CoreRequest): Promise<ApiEnvelope> => {
    if (req.path === '/v1/settings') return envelope(o.settings ?? { APP_MARKET: 'IN', MIRROR_MIN_COMPARABLE: 2 });
    if (req.path === '/v1/workspaces') return envelope([{ id: WS, modelRoute: o.route ?? 'states_only' }]);
    if (req.path.endsWith('/preview')) return o.preview ?? envelope([scenario('replace_now'), scenario('repair')]);
    return envelope(casePayload(o.template ?? 'repair_or_replace', o.missing, o.opinions));
  };
}

const req: CoreRequest = {
  method: 'POST',
  path: `/v1/cases/${CASE}/screen`,
  query: {},
  context: { actorId: 'owner', vaultId: 'vault_01ARZ3NDEKTSV4RRFFQ69G5FAV', requestId: 'r1' },
};

type Seen = Parameters<ScreenGenerator['generate']>[0];
function recordingGenerator(result?: { program: string }): ScreenGenerator & { seen?: Seen } {
  const g: ScreenGenerator & { seen?: Seen } = {
    generate: async (input) => {
      g.seen = input;
      if (result !== undefined) return { fallback: false, program: result.program, meta: { model: 'm', promptRevision: 'r1', retries: 0, ms: 1 } };
      return { fallback: true, reason: 'endpoint_unreachable' };
    },
  };
  return g;
}

describe('runScreenPipeline', () => {
  it('builds a leak-free case description from stored state and returns the program', async () => {
    const gen = recordingGenerator({ program: 'root(render)' });
    const out = await runScreenPipeline(fakeHandle(), gen, req, CASE);
    expect(out.success).toBe(true);
    expect((out.data as { fallback: boolean }).fallback).toBe(false);
    const seen = gen.seen?.caseDescription as CaseDescription;
    expect(seen.case.market).toBe('IN');
    expect(seen.options.map((o) => o.id)).toEqual(['replace_now', 'repair']);
    const text = JSON.stringify(seen);
    expect(text).not.toMatch(/5000|INR|[$€£₹¥]/);
    // Missing labels are owner free text; the model only sees opaque tokens.
    expect(seen.missing).toEqual(['missing_item_1']);
    expect(gen.seen?.allowedIds).toEqual([CASE, 'replace_now', 'repair']);
  });

  it('asks for stances the library can show, computed and mapped in code', async () => {
    const gen = recordingGenerator({ program: 'x' });
    await runScreenPipeline(fakeHandle({ missing: ['repair quote'] }), gen, req, CASE);
    expect(gen.seen?.expectedStances).toEqual({ mirror: 'insufficient_history', advisor: 'abstain', challenger: 'question' });
    const seen = gen.seen?.caseDescription as CaseDescription;
    expect([seen.mirror.status, seen.advisor.stance, seen.challenger.stance]).toEqual(['insufficient_history', 'abstain', 'question']);
    for (const word of Object.values(gen.seen?.expectedStances ?? {})) expect(OPINION_STANCES).toContain(word);
  });

  it('uses the Mirror the case payload computed from past decisions, not an empty history (QA 0.1.0)', async () => {
    const gen = recordingGenerator({ program: 'x' });
    const mirror = { kind: 'mirror', stance: 'repair', reasons: ['3 comparable confirmed decisions'], evidenceIds: [], abstained: false, comparableCount: 3 };
    await runScreenPipeline(fakeHandle({ opinions: [mirror] }), gen, req, CASE);
    expect(gen.seen?.expectedStances?.mirror).toBe('repair');
    const seen = gen.seen?.caseDescription as CaseDescription;
    expect(seen.mirror.status).toBe('repair');
  });

  it('describes a template without a calculation by its alternatives, all incomplete', async () => {
    const gen = recordingGenerator({ program: 'x' });
    const out = await runScreenPipeline(fakeHandle({ template: 'renew_or_cancel', missing: [], preview: failure('NOT_SET_UP') }), gen, req, CASE);
    expect(out.success).toBe(true);
    const seen = gen.seen?.caseDescription as CaseDescription;
    expect(seen.case.type).toBe('renew_or_cancel');
    expect(seen.options).toEqual([{ id: 'renew', state: 'incomplete' }, { id: 'cancel', state: 'incomplete' }]);
    expect(gen.seen?.expectedStances).toEqual({ mirror: 'insufficient_history', advisor: 'wait', challenger: 'abstain' });
  });

  it('sends nothing to a model for a workspace whose route is none', async () => {
    const gen = recordingGenerator({ program: 'x' });
    const out = await runScreenPipeline(fakeHandle({ route: 'none' }), gen, req, CASE);
    expect(out.data).toEqual({ fallback: true, reason: 'route_none' });
    expect(gen.seen).toBeUndefined();
  });

  it('answers not-set-up when APP_MARKET is missing instead of inventing one', async () => {
    const out = await runScreenPipeline(fakeHandle({ settings: {} }), recordingGenerator({ program: 'x' }), req, CASE);
    expect(out.success).toBe(false);
    expect((out.error as { code: string }).code).toBe('NOT_SET_UP');
  });

  it('reports generator_unavailable when no generator is wired', async () => {
    const out = await runScreenPipeline(fakeHandle(), undefined, req, CASE);
    expect((out.data as { reason: string }).reason).toBe('generator_unavailable');
  });

  it('passes through a generator fallback unchanged', async () => {
    const out = await runScreenPipeline(fakeHandle(), recordingGenerator(), req, CASE);
    expect(out.data).toEqual({ fallback: true, reason: 'endpoint_unreachable' });
  });

  it('propagates a preview failure other than a missing calculation', async () => {
    const out = await runScreenPipeline(fakeHandle({ preview: failure('LOCKED') }), recordingGenerator({ program: 'x' }), req, CASE);
    expect(out.success).toBe(false);
    expect((out.error as { code: string }).code).toBe('LOCKED');
  });
});
