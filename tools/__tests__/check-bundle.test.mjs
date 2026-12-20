import { describe, expect, it } from 'vitest';
import { CONTENT_BUDGET, ROUTE_BUDGET, checkBundle, closure, formatRows } from '../check-bundle.mjs';

// A small manifest in Vite's shape: an entry, two routes and some content chunks.
function manifest() {
  return {
    'index.html': { file: 'assets/index.js', src: 'index.html', isEntry: true, imports: ['_vendor.js'], dynamicImports: ['src/a.tsx', 'src/b.tsx', 'src/card.tsx', 'node_modules/maplibre-gl/dist/maplibre-gl.js'] },
    '_vendor.js': { file: 'assets/vendor.js' },
    'src/a.tsx': { file: 'assets/a.js', src: 'src/a.tsx', isDynamicEntry: true, imports: ['index.html', '_shared.js'] },
    'src/b.tsx': { file: 'assets/b.js', src: 'src/b.tsx', isDynamicEntry: true, imports: ['index.html'] },
    'src/card.tsx': { file: 'assets/card.js', src: 'src/card.tsx', isDynamicEntry: true, imports: ['index.html', '_shared.js'] },
    '_shared.js': { file: 'assets/shared.js' },
    'node_modules/maplibre-gl/dist/maplibre-gl.js': { file: 'assets/map.js', src: 'node_modules/maplibre-gl/dist/maplibre-gl.js', isDynamicEntry: true },
  };
}

const sizes = { 'assets/index.js': 60_000, 'assets/vendor.js': 40_000, 'assets/a.js': 20_000, 'assets/shared.js': 10_000, 'assets/b.js': 5_000, 'assets/card.js': 8_000, 'assets/map.js': 280_000 };
const sizeOf = (file) => sizes[file];
const exempt = { 'maplibre-gl': 'map, loads on demand' };

describe('web bundle budget', () => {
  it('follows static imports only', () => {
    expect([...closure(manifest(), 'src/a.tsx')].sort()).toEqual(['_shared.js', '_vendor.js', 'index.html', 'src/a.tsx']);
  });

  it('charges each route the entry plus its own static imports', () => {
    const { rows, failures } = checkBundle(manifest(), sizeOf, ['src/a.tsx', 'src/b.tsx'], exempt);
    expect(failures).toEqual([]);
    expect(rows.find((r) => r.name === 'src/a.tsx')?.bytes).toBe(130_000);
    expect(rows.find((r) => r.name === 'src/b.tsx')?.bytes).toBe(105_000);
    // Content chunks are charged only what they add to the entry.
    expect(rows.find((r) => r.name === 'src/card.tsx')).toMatchObject({ kind: 'content', bytes: 18_000 });
    expect(rows.find((r) => r.name.includes('maplibre'))).toMatchObject({ kind: 'exempt', limit: null });
  });

  it('does not charge a content chunk for a route it imports, which is already loaded when it opens', () => {
    const m = manifest();
    m['src/card.tsx'].imports = ['index.html', 'src/a.tsx'];
    const { rows } = checkBundle(m, sizeOf, ['src/a.tsx', 'src/b.tsx'], exempt);
    // card.tsx opens from route a: a and its shared chunk are not charged again.
    expect(rows.find((r) => r.name === 'src/card.tsx')).toMatchObject({ kind: 'content', bytes: 8_000 });
  });

  it('fails a route over the route budget and content over the content budget', () => {
    const big = { ...sizes, 'assets/a.js': ROUTE_BUDGET, 'assets/card.js': CONTENT_BUDGET + 1 };
    const { failures } = checkBundle(manifest(), (f) => big[f], ['src/a.tsx'], exempt);
    expect(failures.some((f) => f.startsWith('route src/a.tsx'))).toBe(true);
    expect(failures.some((f) => f.startsWith('content src/card.tsx'))).toBe(true);
  });

  it('fails when a listed route is no longer a lazy chunk, so the list cannot drift', () => {
    const { failures } = checkBundle(manifest(), sizeOf, ['src/a.tsx', 'src/gone.tsx'], exempt);
    expect(failures).toContain('route src/gone.tsx: not a lazy chunk in this build');
  });

  it('finds a route Vite keyed by chunk name instead of source path', () => {
    const m = manifest();
    m['_b-123.js'] = { ...m['src/b.tsx'], src: undefined, name: 'b' };
    delete m['_b-123.js'].src;
    delete m['src/b.tsx'];
    const { rows, failures } = checkBundle(m, sizeOf, ['src/b.tsx'], exempt);
    expect(failures).toEqual([]);
    expect(rows.find((r) => r.name === 'src/b.tsx')?.bytes).toBe(105_000);
  });

  it('fails an entry that alone is over the route budget', () => {
    const { failures } = checkBundle(manifest(), (f) => (f === 'assets/index.js' ? ROUTE_BUDGET + 1 : sizeOf(f)), [], exempt);
    expect(failures[0]).toMatch(/^entry: /);
  });

  it('prints one line per chunk with its limit or its exemption reason', () => {
    const { rows } = checkBundle(manifest(), sizeOf, ['src/a.tsx'], exempt);
    const text = formatRows(rows);
    expect(text).toMatch(/route\s+src\/a\.tsx\s+130\.0 kB\s+limit 150\.0 kB/);
    expect(text).toContain('exempt: map, loads on demand');
  });
});
