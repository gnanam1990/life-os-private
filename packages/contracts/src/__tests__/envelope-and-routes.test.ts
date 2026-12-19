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

const routeFor = (method: string, path: string) => {
  const found = ROUTES.find((r) => r.method === method && r.path === path);
  if (!found) throw new Error(`route missing: ${method} ${path}`);
  return found;
};

it('the connections route accepts the typed key in the request body', () => {
  const route = routeFor('PUT', '/v1/connections/{service}');
  expect(route.request.safeParse({ key: 'typed-by-owner' }).success).toBe(true);
  expect(route.request.safeParse({}).success).toBe(false);
});

it('a typed route accepts an error envelope as its response', () => {
  const route = routeFor('GET', '/v1/cases/{id}');
  const errorEnvelope = { success: false, data: null, error: { code: 'NOT_FOUND', message: 'gone' }, meta: {} };
  expect(route.response.safeParse(errorEnvelope).success).toBe(true);
});

it('case list and detail responses carry the documented payloads', () => {
  const list = routeFor('GET', '/v1/cases');
  expect(list.response.safeParse({ success: true, data: { cases: [], countsByState: { open: 2 } }, error: null, meta: {} }).success).toBe(true);
  expect(list.response.safeParse({ success: true, data: [], error: null, meta: {} }).success).toBe(false);
  const detail = routeFor('GET', '/v1/cases/{id}');
  const bare = { success: true, data: { id: 'case_x' }, error: null, meta: {} };
  expect(detail.response.safeParse(bare).success).toBe(false);
});
