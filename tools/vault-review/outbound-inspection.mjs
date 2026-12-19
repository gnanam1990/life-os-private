import { createServer } from 'node:http';

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });
}

export async function startOutboundInspector() {
  const requests = [];
  const server = createServer((req, res) => {
    readBody(req).then((body) => {
      const host = String(req.headers.host ?? '').split(':')[0] ?? '';
      const headerText = Object.entries(req.headers)
        .map(([name, value]) => `${name}:${Array.isArray(value) ? value.join(',') : String(value ?? '')}`)
        .join('\n');
      requests.push({
        method: req.method ?? '',
        host,
        path: req.url ?? '',
        headerNames: Object.keys(req.headers).sort(),
        headerText,
        authorizationPresent: typeof req.headers.authorization === 'string',
        body,
      });
      res.writeHead(502, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ errorCode: 'INSPECTION_STOPPED' }));
    });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('outbound inspector did not bind');
  return {
    port: address.port,
    requests,
    async close() {
      await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    },
  };
}

export function scanInspectedRequests(requests, markers, expectedHosts, workspace) {
  const markerLeaks = [];
  const modelRequests = [];
  for (const request of requests) {
    const surface = `${request.method} ${request.host}${request.path}\n${request.headerText}\n${request.body}`;
    for (const marker of markers) {
      if (surface.includes(marker)) markerLeaks.push({ path: request.path.split('?')[0], marker });
    }
    if (/model|openai|chat\/completions/i.test(surface)) modelRequests.push(request.path.split('?')[0]);
  }
  const hostsContacted = [...new Set(requests.map((request) => request.host))].sort();
  const unexpectedHosts = hostsContacted.filter((host) => !expectedHosts.includes(host));
  const healthModelFree = workspace !== 'health' || modelRequests.length === 0;
  return {
    markerLeaks,
    hostsContacted,
    unexpectedHosts,
    modelRequests,
    passed: requests.length > 0 && markerLeaks.length === 0 && unexpectedHosts.length === 0 && healthModelFree,
  };
}
