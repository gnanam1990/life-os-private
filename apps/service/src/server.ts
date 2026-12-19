import { Hono } from 'hono';
import { createServer, type Server } from 'node:http';
import type { Ports } from '@lifeos/contracts';
import { createLifeOs } from '@lifeos/app-core';

export function serveOnLoopback(app: Hono, port: number): Server {
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = chunks.length > 0 ? Buffer.concat(chunks).toString() : undefined;
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (typeof v === 'string') headers.set(k, v);
    }
    const request = new Request(`http://127.0.0.1${req.url ?? '/'}`, {
      method: req.method ?? 'GET',
      headers,
      ...(body !== undefined && req.method !== 'GET' && req.method !== 'HEAD' ? { body } : {}),
    });
    const response = await app.fetch(request);
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  server.listen(port, '127.0.0.1');
  return server;
}

export interface ServiceOptions {
  ports: Ports;
  sessionToken: string;
  allowedOrigins: readonly string[];
}

export function createServiceApp(options: ServiceOptions): Hono {
  const core = createLifeOs(options.ports);
  const app = new Hono();

  app.use('*', async (c, next) => {
    const origin = c.req.header('origin');
    if (origin !== undefined && !options.allowedOrigins.includes(origin)) {
      return c.json({ success: false, data: null, error: { code: 'SCOPE_DENIED', message: 'origin not allowed', fields: {} }, meta: {} }, 403);
    }
    const auth = c.req.header('authorization');
    if (c.req.path !== '/v1/health' && auth !== `Bearer ${options.sessionToken}`) {
      return c.json({ success: false, data: null, error: { code: 'SCOPE_DENIED', message: 'bad session token', fields: {} }, meta: {} }, 401);
    }
    await next();
  });

  app.get('/v1/health', (c) => c.json({ ok: true }));

  app.all('/v1/*', async (c) => {
    const vaultId = c.req.header('x-vault-id') ?? '';
    const actorId = c.req.header('x-actor-id') ?? '';
    const requestId = c.req.header('x-request-id') ?? '';
    const expectedRevisionHeader = c.req.header('x-expected-revision');
    let body: unknown;
    try {
      body = c.req.method === 'GET' || c.req.method === 'DELETE' ? undefined : await c.req.json();
    } catch {
      body = undefined;
    }
    const envelope = await core.handle({
      method: c.req.method,
      path: c.req.path,
      body,
      context: {
        actorId,
        vaultId,
        requestId,
        ...(expectedRevisionHeader !== undefined
          ? { expectedRevision: Number.parseInt(expectedRevisionHeader, 10) }
          : {}),
      },
    });
    return c.json(envelope, envelope.success ? 200 : 422);
  });

  return app;
}

export { createLifeOs };
