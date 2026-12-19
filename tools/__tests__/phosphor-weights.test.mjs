import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ICON_WEIGHTS, keepWeights, phosphorWeights } from '../phosphor-weights.mjs';

const require = createRequire(join(process.cwd(), 'apps/web/package.json'));
const dist = dirname(require.resolve('@phosphor-icons/react'));
const folderDefs = readFileSync(join(dist, 'defs', 'Folder.es.js'), 'utf8');

describe('phosphor weights build plugin', () => {
  it('keeps exactly the drawn weights of a real icon definition', async () => {
    const out = keepWeights(folderDefs, ICON_WEIGHTS);
    expect(out.length).toBeLessThan(folderDefs.length * 0.7);
    for (const w of ICON_WEIGHTS) expect(out).toContain(`"${w}"`);
    for (const w of ['duotone', 'light', 'thin']) expect(out).not.toContain(`"${w}"`);
    // The result is still a module whose default export is a Map of the kept weights.
    const react = { createElement: (type, props, ...children) => ({ type, props, children }), Fragment: 'frag' };
    const body = out.replace(/^import \* as e from "react";/, '').replace(/export \{\s*t as default\s*\};\s*$/, 'return t;');
    const map = new Function('e', body)(react);
    expect([...map.keys()].sort()).toEqual([...ICON_WEIGHTS].sort());
  });

  it('leaves a definition alone when its shape is not the expected one', () => {
    expect(keepWeights('export default new Map([]);', ICON_WEIGHTS)).toBe('export default new Map([]);');
    expect(keepWeights(folderDefs, ['regular', 'nonexistent'])).toBe(folderDefs);
  });

  it('only touches Phosphor definition modules', () => {
    const plugin = phosphorWeights();
    expect(plugin.transform('const x = 1;', '/src/app.tsx')).toBeNull();
    expect(plugin.transform(folderDefs, join(dist, 'defs', 'Folder.es.js'))?.code.length).toBeLessThan(folderDefs.length);
  });
});
