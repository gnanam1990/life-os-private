import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { Server } from 'node:http';
import type { Ports, SecretName } from '@lifeos/contracts';
import { NodeDbFactory } from '@lifeos/store/drivers/node';
import { createServiceApp, serveOnLoopback, type ServiceApp } from '../server.js';

const VAULT = `vault_${'0'.repeat(25)}A`;

function makePorts(dataDir: string): Ports {
  const keys = new Map<string, Uint8Array>();
  const secrets = new Map<string, string>();
  return {
    clock: { now: () => new Date('2026-12-19T00:00:00.000Z'), timezone: () => 'UTC' },
    dbFactory: new NodeDbFactory(dataDir),
    keyProvider: {
      async getVaultKey(vaultId: string) {
        const existing = keys.get(vaultId);
        if (existing) return { ok: true as const, value: existing };
        return { ok: false as const, error: 'NOT_FOUND' as const };
      },
      async createVaultKey(vaultId: string) {
        const key = crypto.getRandomValues(new Uint8Array(32));
        keys.set(vaultId, key);
        return key;
      },
      async deleteVaultKey(vaultId: string) {
        keys.delete(vaultId);
      },
    },
    secretStore: {
      async has(name: SecretName) {
        return secrets.has(name);
      },
      async get(name: SecretName) {
        return secrets.get(name) ?? null;
      },
      async set(name: SecretName, value: string) {
        secrets.set(name, value);
      },
      async delete(name: SecretName) {
        secrets.delete(name);
      },
    },
    httpClient: {
      async request() {
        return { ok: false as const, error: 'NETWORK' as const };
      },
    },
  };
}

const TOKEN = 'test-session-token';
let server: Server;
let app: ServiceApp;
let base: string;
let dir: string;

beforeAll(async () => {
  dir = join(tmpdir(), `lifeos-service-${Date.now()}`);
  const ports = makePorts(dir);
  await ports.keyProvider.createVaultKey(VAULT);
  app = createServiceApp({
    ports,
    sessionToken: TOKEN,
    allowedOrigins: ['http://localhost:5173'],
  });
  server = serveOnLoopback(app, 0);
  await new Promise<void>((resolve) => server.on('listening', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('no address');
  base = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  // Close the vault databases first: Windows cannot unlink an open SQLite file.
  await app.dispose();
  await rm(dir, { recursive: true, force: true });
});

describe('http host', () => {
  it('listens on 127.0.0.1 only', () => {
    const address = server.address();
    expect(typeof address).not.toBe('string');
    if (address !== null && typeof address !== 'string') {
      expect(address.address).toBe('127.0.0.1');
    }
  });

  it('rejects a request without the session token', async () => {
    const res = await fetch(`${base}/v1/cases`, { headers: { 'x-vault-id': VAULT } });
    expect(res.status).toBe(401);
  });

  it('rejects an origin outside the allow-list', async () => {
    const res = await fetch(`${base}/v1/cases`, {
      headers: { authorization: `Bearer ${TOKEN}`, origin: 'https://evil.example.org', 'x-vault-id': VAULT },
    });
    expect(res.status).toBe(403);
  });

  it('serves a case round trip with the token and an allowed origin', async () => {
    const created = await fetch(`${base}/v1/cases`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${TOKEN}`,
        origin: 'http://localhost:5173',
        'content-type': 'application/json',
        'x-vault-id': VAULT,
        'x-actor-id': 'prof_a',
        'x-request-id': 'req-http-1',
      },
      body: JSON.stringify({ template: 'repair_or_replace', objective: 'Washer broken', currency: 'USD' }),
    });
    expect(created.status).toBe(200);
    const body = (await created.json()) as { success: boolean; data: { caseId: string } };
    expect(body.success).toBe(true);
    expect(body.data.caseId.startsWith('case_')).toBe(true);

    const listed = await fetch(`${base}/v1/cases`, {
      headers: { authorization: `Bearer ${TOKEN}`, 'x-vault-id': VAULT },
    });
    const listBody = (await listed.json()) as { success: boolean; data: { cases: unknown[] } };
    expect(listBody.success).toBe(true);
    expect(listBody.data.cases.length).toBe(1);
  });
});

describe('one core behind the host', () => {
  it('exposes the core it serves, so the composition root never opens a second one', async () => {
    const res = await app.core.handle({ method: 'GET', path: '/v1/plans', query: {}, context: { actorId: 'owner', vaultId: VAULT, requestId: 'r-core' } });
    expect(res.success).toBe(true);
  });

  it('passes the query string to list routes over HTTP', async () => {
    const res = await fetch(`${base}/v1/actions?state=awaiting_approval`, {
      headers: { authorization: `Bearer ${TOKEN}`, 'x-vault-id': VAULT, 'x-actor-id': 'owner' },
    });
    expect(res.status).toBe(200);
    const bad = await fetch(`${base}/v1/actions?state=nope`, {
      headers: { authorization: `Bearer ${TOKEN}`, 'x-vault-id': VAULT, 'x-actor-id': 'owner' },
    });
    expect(bad.status).toBe(422);
  });
});