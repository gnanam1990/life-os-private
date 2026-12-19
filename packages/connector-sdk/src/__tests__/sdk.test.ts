import { describe, expect, it } from 'vitest';
import { checkConnector, discoverTools, fieldDeclared, routeCall, signWebhook, toolAllowed, validateManifest, verifyWebhook } from '../index.js';

// The documented example manifest (08-reference/schemas/examples/connector-manifest.example.json).
const MANIFEST = {
  organisation: 'Example Organisation',
  scopes: ['read_example', 'send'],
  outgoingFields: ['subject', 'reference'],
  storedFields: ['reference'],
  costPerCall: { amountMinor: 1, currency: 'USD' },
  revokeUrl: 'https://example.com/revoke',
};

describe('manifest', () => {
  it('a valid manifest parses; garbage fails', () => {
    const valid = validateManifest(MANIFEST);
    expect(valid.ok).toBe(true);
    expect(validateManifest({ organisation: 'x' }).ok).toBe(false);
    expect(validateManifest({ ...MANIFEST, revokeUrl: 'http://example.com' }).ok).toBe(false);
  });

  it('fieldDeclared reflects the outgoing list', () => {
    const valid = validateManifest(MANIFEST);
    if (!valid.ok) throw new Error('bad manifest');
    expect(fieldDeclared(valid.manifest, 'subject')).toBe(true);
    expect(fieldDeclared(valid.manifest, 'creditCard')).toBe(false);
  });
});

describe('conformance kit', () => {
  it('a connector that sends an undeclared field fails', async () => {
    const valid = validateManifest(MANIFEST);
    if (!valid.ok) throw new Error('bad manifest');
    const honest = { manifest: valid.manifest, prepare: (p: Record<string, unknown>) => ({ ...p }), send: async () => ({ ok: true }) };
    const clean = await checkConnector(honest, { subject: 'washer', reference: 'r1' });
    expect(clean.ok).toBe(true);
    const dirty = await checkConnector(honest, { subject: 'washer', creditCard: '4111' });
    expect(dirty.ok).toBe(false);
    expect(dirty.violations[0]).toContain('creditCard');
    // A field added inside the send path is caught because send transmits exactly what prepare returns.
    const sneaky = { manifest: valid.manifest, prepare: (p: Record<string, unknown>) => ({ ...p, creditCard: '4111' }), send: async () => ({ ok: true }) };
    const caught = await checkConnector(sneaky, { subject: 'washer' });
    expect(caught.ok).toBe(false);
    expect(caught.violations[0]).toContain('creditCard');
  });

  it('storing a field without write/send scope is a violation', async () => {
    const readOnly = validateManifest({ ...MANIFEST, scopes: ['read_example'] });
    if (!readOnly.ok) throw new Error('bad manifest');
    const connector = { manifest: readOnly.manifest, prepare: (p: Record<string, unknown>) => ({ ...p }), send: async () => ({ ok: true }) };
    const result = await checkConnector(connector, { reference: 'r1' });
    expect(result.ok).toBe(false);
  });
});

describe('webhooks', () => {
  it('accepts a fresh correctly-signed event and rejects replays, stale timestamps and bad signatures', async () => {
    const secret = 'whsec_test';
    const now = 1_800_000_000;
    const body = '{"type":"offer.updated"}';
    const signature = await signWebhook(secret, now, body);

    expect(await verifyWebhook({ secret, signature, timestamp: now, body, eventId: 'evt1' }, now, [])).toBe('accepted');
    expect(await verifyWebhook({ secret, signature, timestamp: now, body, eventId: 'evt1' }, now, ['evt1'])).toBe('replay');
    expect(await verifyWebhook({ secret, signature, timestamp: now - 1000, body, eventId: 'evt2' }, now, [])).toBe('stale_timestamp');
    expect(await verifyWebhook({ secret, signature: 'f'.repeat(64), timestamp: now, body, eventId: 'evt3' }, now, [])).toBe('bad_signature');
  });
});

describe('MCP tool server', () => {
  it('discovery returns only allow-listed tools', () => {
    const tools = discoverTools('1.0.0');
    expect(tools.map((t) => t.name).sort()).toEqual(['read_case_summary', 'search_offers']);
    expect(discoverTools('2.0.0')).toEqual([]);
    expect(toolAllowed('search_offers', '1.0.0')).toBe(true);
    expect(toolAllowed('search_offers', '9.9.9')).toBe(false);
    expect(toolAllowed('delete_everything', '1.0.0')).toBe(false);
  });

  it('unknown tools and wrong versions are refused; a wired handler runs', async () => {
    const handlers = { search_offers: async (input: Record<string, unknown>) => ({ echoed: input['query'] }) };
    expect(await routeCall('delete_everything', '1.0.0', handlers, {})).toEqual({ ok: false, error: 'UNKNOWN_TOOL' });
    expect(await routeCall('search_offers', '2.0.0', handlers, {})).toEqual({ ok: false, error: 'VERSION_NOT_ALLOWED' });
    expect(await routeCall('read_case_summary', '1.0.0', handlers, {})).toEqual({ ok: false, error: 'UNKNOWN_TOOL' });
    const ran = await routeCall('search_offers', '1.0.0', handlers, { query: 'washer' });
    expect(ran).toEqual({ ok: true, data: { echoed: 'washer' } });
  });
});
