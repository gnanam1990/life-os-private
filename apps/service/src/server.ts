import { Hono } from 'hono';
import { createServer, type Server } from 'node:http';
import type { Ports } from '@lifeos/contracts';
import { createLifeOs, type LifeOs } from '@lifeos/app-core';

export function serveOnLoopback(app: Hono, port: number): Server {
  const server = createServer((req, res) => {
    // A client that disconnects mid-upload must never take the process down.
    void (async () => {
      try {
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
      } catch {
        if (!res.headersSent) res.writeHead(400);
        res.end();
      }
    })();
  });
  server.listen(port, '127.0.0.1');
  return server;
}

export interface ServiceOptions {
  ports: Ports;
  sessionToken: string;
  allowedOrigins: readonly string[];
}

/**
 * The service's HTTP app plus `dispose`, which closes every vault database the
 * app opened. Windows refuses to delete an open SQLite file, so callers must
 * dispose before removing the data directory or exiting.
 */
export type ServiceApp = Hono & { core: LifeOs; dispose(): Promise<void> };

export function createServiceApp(options: ServiceOptions): ServiceApp {
  const core = createLifeOs(options.ports);
  const app = new Hono();

  app.use('*', async (c, next) => {
    const origin = c.req.header('origin');
    if (origin !== undefined && !options.allowedOrigins.includes(origin)) {
      return c.json({ success: false, data: null, error: { code: 'SCOPE_DENIED', message: 'origin not allowed', fields: {} }, meta: {} }, 403);
    }
    // Browser preflights carry no credentials; answer them for allowed origins only.
    if (c.req.method === 'OPTIONS') {
      return c.newResponse(null, 204, {
        ...(origin !== undefined ? { 'access-control-allow-origin': origin } : {}),
        'access-control-allow-methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
        'access-control-allow-headers': 'authorization, content-type, x-vault-id, x-actor-id, x-request-id, x-expected-revision',
      });
    }
    const auth = c.req.header('authorization');
    if (c.req.path !== '/v1/health' && auth !== `Bearer ${options.sessionToken}`) {
      // CORS headers travel with the rejection, or a browser client cannot even
      // see that authentication failed.
      const headers = origin !== undefined ? { 'access-control-allow-origin': origin } : undefined;
      return c.json({ success: false, data: null, error: { code: 'SCOPE_DENIED', message: 'bad session token', fields: {} }, meta: {} }, 401, headers);
    }
    await next();
    if (origin !== undefined) c.res.headers.set('access-control-allow-origin', origin);
  });

  app.get('/v1/health', (c) => c.json({ ok: true }));

  app.all('/v1/*', async (c) => {
    const vaultId = c.req.header('x-vault-id') ?? '';
    const actorId = c.req.header('x-actor-id') ?? '';
    const expectedRevisionHeader = c.req.header('x-expected-revision');
    let body: unknown;
    try {
      body = c.req.method === 'GET' || c.req.method === 'DELETE' ? undefined : await c.req.json();
    } catch {
      body = undefined;
    }
    // A write without a request id is refused: an empty id would collapse the
    // replay table and silently drop later writes. The id may arrive in the
    // header or the body. Previews persist under their own content key and are
    // exempt.
    const bodyRequestId = typeof body === 'object' && body !== null ? (body as Record<string, unknown>)['requestId'] : undefined;
    const requestId = c.req.header('x-request-id') ?? (typeof bodyRequestId === 'string' ? bodyRequestId : '');
    const isWrite = c.req.method === 'POST' || c.req.method === 'PATCH' || c.req.method === 'PUT';
    const isPreview = c.req.path.endsWith('/preview');
    if (isWrite && !isPreview && requestId.length === 0) {
      return c.json({ success: false, data: null, error: { code: 'VALIDATION_FAILED', message: 'x-request-id is required on writes', fields: {} }, meta: {} }, 422);
    }
    const envelope = await core.handle({
      method: c.req.method,
      path: c.req.path,
      body,
      query: c.req.query(),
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

  return Object.assign(app, { core, dispose: () => core.dispose() });
}

export { createLifeOs };
