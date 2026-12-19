// Runs after `vite build`: fails the landing build when its JavaScript or CSS
// grows past the page budget (gzip bytes, as Vite reports them).
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const JS_BUDGET = 120_000;
const CSS_BUDGET = 40_000;
const assets = join(import.meta.dirname, 'dist', 'assets');

function gzipTotal(ext) {
  return readdirSync(assets)
    .filter((name) => name.endsWith(ext))
    .reduce((sum, name) => sum + gzipSync(readFileSync(join(assets, name))).length, 0);
}

const js = gzipTotal('.js');
const css = gzipTotal('.css');
const line = `landing budget: js ${js} B gzip (max ${JS_BUDGET}), css ${css} B gzip (max ${CSS_BUDGET})\n`;
if (js > JS_BUDGET || css > CSS_BUDGET) {
  process.stderr.write(`over budget. ${line}`);
  process.exit(1);
}
process.stdout.write(line);
