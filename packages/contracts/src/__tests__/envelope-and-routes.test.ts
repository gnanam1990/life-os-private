import { expect, it } from 'vitest';
import { ApiEnvelopeSchema } from '../schemas/api-envelope.js';
import { ROUTES } from '../routes.js';

it('a success response without data fails', () => {
  const bad = { success: true, error: null, meta: {} };
  expect(ApiEnvelopeSchema.safeParse(bad).success).toBe(false);
});

it('an error response without error.code fails', () => {
  const bad = { success: false, data: null, error: { message: 'x' }, meta: {} };
  expect(ApiEnvelopeSchema.safeParse(bad).success).toBe(false);
});

it('a well-formed success parses', () => {
  const good = { success: true, data: { anything: 1 }, error: null, meta: {} };
  expect(ApiEnvelopeSchema.safeParse(good).success).toBe(true);
});

it('a well-formed error parses', () => {
  const good = {
    success: false,
    data: null,
    error: { code: 'NOT_FOUND', message: 'gone' },
    meta: {},
  };
  expect(ApiEnvelopeSchema.safeParse(good).success).toBe(true);
});

it('every route has a request and a response schema', () => {
  expect(ROUTES.length).toBeGreaterThanOrEqual(55);
  for (const route of ROUTES) {
    expect(route.method, route.path).toMatch(/^(GET|POST|PATCH|DELETE|PUT)$/);
    expect(route.path.startsWith('/v1/')).toBe(true);
    expect(typeof route.request?.safeParse, route.path).toBe('function');
    expect(typeof route.response?.safeParse, route.path).toBe('function');
  }
});
