// `pnpm check:bundle`: the web app's JavaScript budget, read from the Vite manifest after
// `build:web` (docs/LOCAL-CI.md). Sizes are gzip, in kB of 1000 bytes as Vite prints them.
//
//   route budget    the first paint of every route: the entry chunk and its static imports,
//                   plus the route's own chunk and its static imports, at most 150 kB.
//   content budget  code that loads after a route has painted, behind a skeleton (cards, case
//                   tabs, the OpenUI renderer, menus, sheets): what it adds on top of the entry,
//                   at most 150 kB per chunk.
//
// A route is a chunk whose source is in ROUTE_SOURCES; a route listed there and missing from the
// build fails the check, so the list cannot drift from the app. EXEMPT names the only chunks
// outside both budgets, each with its reason.

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

export const ROUTE_BUDGET = 150_000;
export const CONTENT_BUDGET = 150_000;

/** Sources of the lazy route screens (app.tsx screen table and the chat shell). */
export const ROUTE_SOURCES = [
  'src/chat/thread/thread-route.tsx',
  'src/chat/thread/new-chat.tsx',
  'src/chat/case-route.tsx',
  'src/views/today.tsx',
  'src/views/receipt.tsx',
  'src/views/standard.tsx',
  'src/views/settings.tsx',
  'src/views/open-case.tsx',
  'src/views/nav-views.tsx',
  'src/views/approvals-view.tsx',
  'src/views/decisions-view.tsx',
  'src/views/vault-views.tsx',
  'src/views/workspaces-view.tsx',
  'src/views/tool-views.tsx',
];

/** Chunks outside both budgets. Keyed by a fragment of the source path. */
export const EXEMPT = {
  'maplibre-gl': 'the trip map library; it loads only inside the Travel workspace map card once a tile source with receipts is configured, never with a route',
};

/** Static-import closure of a manifest key (the key itself included). */
export function closure(manifest, key, seen = new Set()) {
  if (seen.has(key) || manifest[key] === undefined) return seen;
  seen.add(key);
  for (const dep of manifest[key].imports ?? []) closure(manifest, dep, seen);
  return seen;
}

/** Whether a manifest chunk is the lazy chunk of a route source. Vite keys a dynamic entry by its
 * source path, or (when other chunks also import it) by `_name-hash.js` with only its name. */
export function isChunkOf(key, chunk, route) {
  if (chunk.src !== undefined) return chunk.src.endsWith(route);
  const base = route.split('/').pop()?.replace(/\.[jt]sx?$/, '');
  return key.startsWith('_') && chunk.name === base;
}

/**
 * Checks a Vite manifest against the budgets. `sizeOf(file)` returns the gzip size of a built
 * file in bytes. Returns the rows to print and the list of failures.
 */
export function checkBundle(manifest, sizeOf, routes = ROUTE_SOURCES, exempt = EXEMPT) {
  const entryKey = Object.keys(manifest).find((k) => manifest[k].isEntry === true);
  if (entryKey === undefined) return { rows: [], failures: ['the manifest has no entry chunk'] };
  const initial = closure(manifest, entryKey);
  const total = (keys) => [...keys].reduce((sum, k) => sum + sizeOf(manifest[k].file), 0);
  const initialBytes = total(initial);
  const rows = [{ kind: 'entry', name: manifest[entryKey].src ?? entryKey, bytes: initialBytes, limit: ROUTE_BUDGET }];
  const failures = [];
  if (initialBytes > ROUTE_BUDGET) failures.push(`entry: ${kb(initialBytes)} over ${kb(ROUTE_BUDGET)}`);

  const routeKeys = new Set();
  for (const route of routes) {
    const key = Object.keys(manifest).find((k) => manifest[k].isDynamicEntry === true && isChunkOf(k, manifest[k], route));
    if (key !== undefined) routeKeys.add(key);
    if (key === undefined) {
      failures.push(`route ${route}: not a lazy chunk in this build`);
      continue;
    }
    const bytes = total(new Set([...initial, ...closure(manifest, key)]));
    rows.push({ kind: 'route', name: route, bytes, limit: ROUTE_BUDGET });
    if (bytes > ROUTE_BUDGET) failures.push(`route ${route}: ${kb(bytes)} over ${kb(ROUTE_BUDGET)}`);
  }

  for (const [key, chunk] of Object.entries(manifest)) {
    if (chunk.isDynamicEntry !== true || routes.some((r) => isChunkOf(key, chunk, r))) continue;
    const name = chunk.src ?? key;
    const reason = Object.entries(exempt).find(([fragment]) => name.includes(fragment))?.[1];
    // A content chunk that imports a route chunk opens inside that route: the route's own
    // first paint (already charged above) is loaded by then and is not charged again.
    const reach = closure(manifest, key);
    const loaded = new Set(initial);
    for (const k of reach) if (k !== key && routeKeys.has(k)) for (const d of closure(manifest, k)) loaded.add(d);
    const added = [...reach].filter((k) => !loaded.has(k));
    const bytes = total(added);
    rows.push({ kind: reason === undefined ? 'content' : 'exempt', name, bytes, limit: reason === undefined ? CONTENT_BUDGET : null, reason });
    if (reason === undefined && bytes > CONTENT_BUDGET) failures.push(`content ${name}: adds ${kb(bytes)}, over ${kb(CONTENT_BUDGET)}`);
  }
  return { rows, failures };
}

export function kb(bytes) {
  return `${(bytes / 1000).toFixed(1)} kB`;
}

export function formatRows(rows) {
  const width = Math.max(...rows.map((r) => r.name.length));
  return rows
    .map((r) => {
      const limit = r.limit === null ? `exempt: ${r.reason}` : `limit ${kb(r.limit)}`;
      const size = r.kind === 'content' || r.kind === 'exempt' ? `+${kb(r.bytes)}` : kb(r.bytes);
      return `  ${r.kind.padEnd(7)}  ${r.name.padEnd(width)}  ${size.padStart(10)}  ${limit}`;
    })
    .join('\n');
}

function main() {
  const dist = resolve(process.argv[2] ?? 'apps/web/dist');
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(join(dist, '.vite', 'manifest.json'), 'utf8'));
  } catch {
    process.stderr.write(`check:bundle: no Vite manifest under ${dist}. Run the web build first.\n`);
    process.exit(1);
  }
  const sizeOf = (file) => gzipSync(readFileSync(join(dist, file))).length;
  const { rows, failures } = checkBundle(manifest, sizeOf);
  process.stdout.write(`Web bundle (gzip)\n${formatRows(rows)}\n`);
  if (failures.length > 0) {
    process.stderr.write(`check:bundle: FAIL\n${failures.map((f) => `  ${f}`).join('\n')}\n`);
    process.exit(1);
  }
  process.stdout.write('check:bundle: PASS\n');
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) main();
