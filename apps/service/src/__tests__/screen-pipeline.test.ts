import { describe, expect, it } from 'vitest';
import type { CoreRequest, LifeOs } from '@lifeos/app-core';
import type { ApiEnvelope, CaseDescription, ScreenGenerator } from '@lifeos/contracts';
import { runScreenPipeline } from '../screen-pipeline.js';

const NOW = '2026-12-19T08:00:00Z';

function envelope(data: unknown): ApiEnvelope {
  return { success: true, data, error: null, meta: {} } as ApiEnvelope;
}

const scenario = {
  id: 'scn_01ARZ3NDEKTSV4RRFFQ69G5FAV',
  caseId: 'case_01ARZ3NDEKTSV4RRFFQ69G5FAV',
  optionId: 'replace_now',
  removedComponentIds: [],
  remaining: { amountMinor: 5000, currency: 'INR' },
  state: 'fits',
  withdrawnReason: null,
  vaultId: 'vault_01ARZ3NDEKTSV4RRFFQ69G5FAV',
  revision: 1,
  createdAt: NOW,
  updatedAt: NOW,
};

const casePayload = {
  case: {
    id: 'case_01ARZ3NDEKTSV4RRFFQ69G5FAV',
    template: 'repair_or_replace',
    objective: 'washing machine drum broken',
    missing: ['repair quote'],
    lockedItemIds: [],
  },
  offers: [
    {
      id: 'offer_01ARZ3NDEKTSV4RRFFQ69G5FAV',
      sourceEndpoint: 'search-products',
      match: 'exact',
      price: { label: 'observed' },
    },
  ],
  shops: [],
  scenarios: [scenario],
  opinions: [],
  labels: [],
};

function fakeCore(): LifeOs {
  return {
    handle: async (req: CoreRequest) => {
      if (req.path === '/v1/settings') return envelope({ APP_MARKET: 'IN', MIRROR_MIN_COMPARABLE: 2 });
      if (req.path.endsWith('/preview')) return envelope([scenario]);
      return envelope(casePayload);
    },
    subscribe: async () => ({ ok: false as const, error: 'NOT_FOUND' as const }),
    idle: async () => {},
    dispose: async () => {},
  };
}

const req: CoreRequest = {
  method: 'POST',
  path: '/v1/cases/case_01ARZ3NDEKTSV4RRFFQ69G5FAV/screen',
  query: {},
  context: { actorId: 'owner', vaultId: 'vault_01ARZ3NDEKTSV4RRFFQ69G5FAV', requestId: 'r1' },
};

function recordingGenerator(result?: { program: string }): ScreenGenerator & { seen?: CaseDescription } {
  const g: ScreenGenerator & { seen?: CaseDescription } = {
    generate: async (input) => {
      g.seen = input.caseDescription;
      if (result !== undefined) {
        return { fallback: false, program: result.program, meta: { model: 'm', promptRevision: 'r1', retries: 0, ms: 1 } };
      }
      return { fallback: true, reason: 'endpoint_unreachable' };
    },
  };
  return g;
}

describe('runScreenPipeline', () => {
  it('builds a leak-free case description from stored state and returns the program', async () => {
    const gen = recordingGenerator({ program: 'root(render)' });
    const out = await runScreenPipeline(fakeCore(), gen, req, 'case_01ARZ3NDEKTSV4RRFFQ69G5FAV');
    expect(out.success).toBe(true);
    expect((out.data as { fallback: boolean }).fallback).toBe(false);
    const seen = gen.seen;
    expect(seen?.case.market).toBe('IN');
    expect(seen?.options[0]?.state).toBe('fits');
    // The description carries no amounts and no currency symbols.
    const text = JSON.stringify(seen);
    expect(text).not.toMatch(/5000|INR|[$€£₹¥]/);
    // Missing labels are owner free text; the model only sees opaque tokens.
    expect(seen?.missing).toEqual(['missing_item_1']);
    expect(seen?.advisor.stance).toBe('replace_now');
  });

  it('answers not-set-up when APP_MARKET is missing instead of inventing one', async () => {
    const core: LifeOs = {
      handle: async (r: CoreRequest) =>
        envelope(r.path === '/v1/settings' ? {} : r.path.endsWith('/preview') ? [scenario] : casePayload),
      subscribe: async () => ({ ok: false as const, error: 'NOT_FOUND' as const }),
    idle: async () => {},
    dispose: async () => {},
    };
    const out = await runScreenPipeline(core, recordingGenerator({ program: 'x' }), req, 'case_01ARZ3NDEKTSV4RRFFQ69G5FAV');
    expect(out.success).toBe(false);
    expect((out.error as { code: string }).code).toBe('NOT_SET_UP');
  });

  it('reports generator_unavailable when no generator is wired', async () => {
    const out = await runScreenPipeline(fakeCore(), undefined, req, 'case_01ARZ3NDEKTSV4RRFFQ69G5FAV');
    expect(out.success).toBe(true);
    expect((out.data as { reason: string }).reason).toBe('generator_unavailable');
  });

  it('passes through a generator fallback unchanged', async () => {
    const out = await runScreenPipeline(fakeCore(), recordingGenerator(), req, 'case_01ARZ3NDEKTSV4RRFFQ69G5FAV');
    expect(out.success).toBe(true);
    expect((out.data as { fallback: boolean; reason: string })).toEqual({ fallback: true, reason: 'endpoint_unreachable' });
  });

  it('propagates a preview failure with its error code', async () => {
    const core: LifeOs = {
      handle: async (r: CoreRequest) =>
        r.path.endsWith('/preview')
          ? ({ success: false, data: null, error: { code: 'NOT_SET_UP', message: 'no calculation', fields: {} }, meta: {} } as ApiEnvelope)
          : envelope(r.path === '/v1/settings' ? { APP_MARKET: 'IN' } : casePayload),
      subscribe: async () => ({ ok: false as const, error: 'NOT_FOUND' as const }),
    idle: async () => {},
    dispose: async () => {},
    };
    const out = await runScreenPipeline(core, recordingGenerator({ program: 'x' }), req, 'case_01ARZ3NDEKTSV4RRFFQ69G5FAV');
    expect(out.success).toBe(false);
    expect((out.error as { code: string }).code).toBe('NOT_SET_UP');
  });
});
