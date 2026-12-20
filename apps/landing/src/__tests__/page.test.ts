// Guards for the landing page itself: every image is real and present, every
// image is described, and the copy stays free of invented proof and hype.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { downloadVars, downloads, renderAvailability, renderMarkers } from '../downloads';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const RAW = readFileSync(join(APP, 'index.html'), 'utf8');
// The page as it ships: download markers filled from src/downloads.json.
const HTML = renderMarkers(renderAvailability(RAW, downloads), downloadVars(downloads));
const CSS = readFileSync(join(APP, 'src', 'styles.css'), 'utf8');
const TEXT = HTML.replace(/<script[\s\S]*?<\/script>/g, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/\s+/g, ' ');

describe('landing page images', () => {
  const refs = [...HTML.matchAll(/(?:src|srcset|poster)="([^"]+)"/g)].flatMap((m) =>
    (m[1] ?? '').split(',').map((part) => part.trim().split(/\s+/)[0] ?? ''),
  );
  const local = refs.filter((r) => r && !r.startsWith('http') && !r.startsWith('data:') && !r.endsWith('.ts'));

  it('references only files that exist', () => {
    const missing = local.filter((r) => {
      const path = r.startsWith('/') ? join(APP, 'public', r) : join(APP, r);
      return !existsSync(path.split('#')[0] ?? path);
    });
    expect(missing).toEqual([]);
  });

  it('uses screenshots of the app for every product picture', () => {
    const pictures = local.filter((r) => /\.(webp|avif|png|jpe?g)$/.test(r) && !r.startsWith('/film/'));
    expect(pictures.length).toBeGreaterThan(20);
    expect(pictures.every((r) => r.startsWith('src/shots/'))).toBe(true);
  });

  it('gives every img an alt, a width and a height', () => {
    const imgs = [...HTML.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
    expect(imgs.length).toBeGreaterThan(10);
    for (const img of imgs) {
      expect(img, img).toMatch(/\balt="/);
      expect(img, img).toMatch(/\bwidth="\d+"/);
      expect(img, img).toMatch(/\bheight="\d+"/);
    }
  });
});

describe('landing page copy', () => {
  it('invents no social proof', () => {
    expect(TEXT).not.toMatch(/testimonial|trusted by|loved by|customers|\d[\d,]*\+? (?:users|families|people)|as seen in|featured in|press coverage/i);
  });

  it('avoids hype words', () => {
    expect(TEXT).not.toMatch(
      /\b(?:seamless(?:ly)?|effortless(?:ly)?|revolution\w*|unlock|empower\w*|supercharge\w*|game[- ]chang\w*|cutting[- ]edge|next[- ]gen\w*|leverag\w*|robust|elevate|delve|magic(?:al)?|blazing)\b/i,
    );
  });

  it('never uses the words the product avoids', () => {
    expect(TEXT).not.toMatch(/\bAI\b|\bassistant\b|\bprompt\b|!/);
  });

  it('has a real test count in place of the marker', () => {
    expect(HTML).not.toContain('TESTS');
  });

  it('links outside only to the repository and its releases', () => {
    const hrefs = [...HTML.matchAll(/href="(https?:[^"]+)"/g)].map((m) => m[1] ?? '');
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs.every((h) => h === 'https://github.com/gnanam1990/life-os' || h.startsWith('https://github.com/gnanam1990/life-os/releases'))).toBe(true);
  });

  it('has no developer caveats in the hero or the download cards', () => {
    const hero = HTML.slice(HTML.indexOf('id="top"'), HTML.indexOf('id="how"'));
    const cards = HTML.slice(HTML.indexOf('id="download"'), HTML.indexOf('id="source"'));
    for (const part of [hero, cards]) {
      expect(part).not.toMatch(/unsigned|not code-signed|simulator|not checked|debug build|builds only/i);
    }
  });
});

describe('Get Life OS', () => {
  const section = HTML.slice(HTML.indexOf('id="download"'), HTML.indexOf('id="faq"'));

  it('has a card for each platform, iPhone included', () => {
    for (const name of ['Windows', 'macOS', 'Android', 'Web', 'iPhone']) {
      expect(section).toContain(`<h3 class="lp-dl-name">${name}</h3>`);
    }
  });

  it('gives each downloadable platform a button to its release asset and a version line', () => {
    const built = (['windows', 'macos', 'android'] as const).filter((id) => downloads.platforms[id].bytes !== null);
    for (const id of built) {
      const href = `href="https://github.com/gnanam1990/life-os/releases/download/${downloads.tag}/${downloads.platforms[id].asset}"`;
      expect(section).toContain(href);
    }
    expect(section.match(/class="lp-dl-meta">v\d+\.\d+\.\d+/g)?.length).toBe(built.length);
  });

  it('sends the web card to the run-from-source section', () => {
    expect(section).toMatch(/href="#source"[^>]*>[\s\S]*?Run in your browser/);
    expect(HTML).toContain('<details id="source"');
  });

  it('links no file that the release does not hold: an unbuilt Mac card says coming soon', () => {
    for (const id of ['windows', 'macos', 'android'] as const) {
      if (downloads.platforms[id].bytes !== null) continue;
      expect(section).not.toContain(downloads.platforms[id].asset);
      expect(section).not.toContain(`data-download="${id}"`);
      const card = section.slice(section.indexOf('>macOS<'), section.indexOf('>macOS<') + 900);
      expect(card).toContain('Coming soon');
    }
  });

  it('marks iPhone as coming soon without a download button', () => {
    const iphone = section.slice(section.indexOf('>iPhone<'));
    expect(iphone.slice(0, 600)).toContain('Coming soon');
    expect(iphone.slice(0, 600)).not.toContain('data-download');
  });

  it('keeps the honest details in the questions', () => {
    const faq = HTML.slice(HTML.indexOf('id="faq"'));
    expect(faq).toContain('Is the installer signed?');
    expect(faq).toContain('Does it run on iPhone?');
  });
});

describe('landing page motion', () => {
  it('names the properties it moves', () => {
    expect(CSS).not.toMatch(/transition:\s*all|transition-all/);
  });

  it('animates only transform and opacity', () => {
    // Each @keyframes body, found by counting braces.
    const keyframes = CSS.split('@keyframes').slice(1).map((chunk) => {
      let depth = 0;
      let end = 0;
      for (let i = 0; i < chunk.length; i += 1) {
        if (chunk[i] === '{') depth += 1;
        if (chunk[i] === '}') depth -= 1;
        if (depth === 0 && chunk[i] === '}') {
          end = i;
          break;
        }
      }
      return chunk.slice(chunk.indexOf('{') + 1, end);
    });
    expect(keyframes.length).toBeGreaterThan(3);
    for (const body of keyframes) {
      const props = [...body.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
      expect(props.every((p) => p === 'transform' || p === 'opacity'), body).toBe(true);
    }
  });
});
