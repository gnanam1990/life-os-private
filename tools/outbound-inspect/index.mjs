#!/usr/bin/env node
// outbound-inspect: a local proxy for T25. Run it, point OPENAI_BASE_URL or
// MONID_BASE_URL at it, and every outbound request the app makes is logged —
// method, host, path and header names. Bodies are hashed, never printed, so a
// key or case content can never leak into a terminal scrollback.
//
// Usage: node tools/outbound-inspect/index.mjs 127.0.0.1:9999 https://api.monid.dev

import { createServer } from 'node:http';
import { createHash } from 'node:crypto';

const listen = process.argv[2] ?? '127.0.0.1:9999';
const target = process.argv[3];
if (target === undefined || !/^https?:\/\//.test(target)) {
  process.stderr.write('usage: node tools/outbound-inspect/index.mjs listenhost:port https://target\n');
  process.exit(1);
}
const [host, portText] = listen.split(':');

const server = createServer((req, res) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', async () => {
    const body = Buffer.concat(chunks);
    const digest = createHash('sha256').update(body).digest('hex').slice(0, 12);
    const headerNames = Object.keys(req.headers).sort().join(',');
    // Only the path is taken from the caller; host and scheme stay pinned to
    // the configured upstream, so the proxy can never be turned onto another
    // destination.
    const base = new URL(target);
    const pathOnly = (req.url ?? '/').replace(/^https?:\/\/[^/]+/, '');
    const url = new URL(pathOnly, base);
    url.host = base.host;
    url.protocol = base.protocol;
    process.stdout.write(`${req.method} ${url.host}${url.pathname} bytes=${body.length} sha256=${digest} headers=${headerNames}\n`);
    try {
      const headers = {};
      for (const [k, v] of Object.entries(req.headers)) {
        if (k !== 'host' && typeof v === 'string') headers[k] = v;
      }
      const upstream = await fetch(url, { method: req.method, headers, body: body.length > 0 ? body : undefined });
      const text = await upstream.text();
      process.stdout.write(`  <- ${upstream.status} bytes=${text.length}\n`);
      res.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') ?? 'application/json' });
      res.end(text);
    } catch {
      res.writeHead(502);
      res.end('upstream unreachable');
    }
  });
});
const port = Number.parseInt(portText ?? '9999', 10);
server.listen(port, host, () => {
  process.stdout.write(`outbound-inspect listening on ${host}:${port}, forwarding to ${target}\n`);
});
