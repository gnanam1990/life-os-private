import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Design rules that a test can hold (docs/design/DIRECTION.md sections 2.2 and
// 10). If one fails after a token or component edit, the edit broke a rule:
// change the edit, or change DIRECTION first and then this test.

const here = fileURLToPath(new URL('.', import.meta.url));
const SRC = join(here, '..', '..', '..');
const TOKENS = readFileSync(join(SRC, 'styles', 'tokens.css'), 'utf8').replace(/\r\n/g, '\n');

type Rgba = [number, number, number, number];

function block(selector: string): string {
  const start = TOKENS.indexOf(selector);
  if (start < 0) throw new Error(`token block ${selector} not found`);
  return TOKENS.slice(start, TOKENS.indexOf('\n}', start));
}

function parseColour(value: string): Rgba {
  const v = value.trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(v);
  if (hex) {
    const n = parseInt(hex[1]!, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const rgb = /^rgb\((\d+) (\d+) (\d+)(?: \/ ([\d.]+))?\)$/.exec(v);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), rgb[4] === undefined ? 1 : Number(rgb[4])];
  throw new Error(`cannot parse colour ${v}`);
}

function tokens(theme: 'light' | 'dark'): (name: string) => Rgba {
  const light = block(":root,\n[data-theme='light']");
  const dark = block("[data-theme='dark'] {");
  return (name) => {
    const re = new RegExp(`--lo-${name}:\\s*([^;]+);`);
    const hit = (theme === 'dark' ? re.exec(dark) : null) ?? re.exec(light);
    if (!hit) throw new Error(`token --lo-${name} not found`);
    return parseColour(hit[1]!);
  };
}

function over(top: Rgba, base: Rgba): Rgba {
  const a = top[3];
  return [top[0] * a + base[0] * (1 - a), top[1] * a + base[1] * (1 - a), top[2] * a + base[2] * (1 - a), 1];
}

function luminance([r, g, b]: Rgba): number {
  const ch = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

function contrast(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe('contrast (DIRECTION 2.2, recomputed from tokens.css)', () => {
  for (const theme of ['light', 'dark'] as const) {
    const t = tokens(theme);
    const chipOnCard = over(t('chip'), t('card'));

    it(`${theme}: text roles reach 4.5:1 on every surface`, () => {
      for (const ink of ['ink', 'ink-2', 'ink-3']) {
        for (const surface of ['page', 'card', 'raised', 'muted']) {
          expect(contrast(t(ink), t(surface)), `${ink} on ${surface}`).toBeGreaterThanOrEqual(4.5);
        }
        expect(contrast(t(ink), chipOnCard), `${ink} on chip`).toBeGreaterThanOrEqual(4.5);
      }
    });

    it(`${theme}: primary button and banner text reach 4.5:1`, () => {
      expect(contrast(t('btn-primary-ink'), t('btn-primary-bg'))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t('btn-primary-ink'), t('btn-primary-bg-hover'))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t('banner-ink'), t('banner-bg'))).toBeGreaterThanOrEqual(4.5);
    });

    it(`${theme}: status icons reach 3:1 on the card (non-text)`, () => {
      for (const s of ['success', 'danger', 'alert', 'info', 'purple', 'pink']) {
        expect(contrast(t(`${s}-ink`), t('card')), `${s}-ink on card`).toBeGreaterThanOrEqual(3);
      }
    });
  }
});

describe('token names', () => {
  it('no colour shares a name with a type size (text-X would set both)', () => {
    const names = (prefix: string) =>
      new Set([...TOKENS.matchAll(new RegExp(`^\\s*--${prefix}-([a-z0-9-]+):`, 'gm'))].map((m) => m[1]!).filter((n) => !n.includes('--')));
    const colours = names('color');
    const sizes = [...names('text')].filter((n) => !/--/.test(n));
    expect(sizes.filter((s) => colours.has(s))).toEqual([]);
  });
});

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path);
    return /\.(tsx?|css)$/.test(name) ? [path] : [];
  });
}

const KIT_FILES = [
  ...sourceFiles(join(SRC, 'components', 'ui')),
  ...sourceFiles(join(SRC, 'components', 'app-shell')),
  ...sourceFiles(join(SRC, 'gallery')),
  ...sourceFiles(join(SRC, 'chat')),
  ...sourceFiles(join(SRC, 'motion')),
  ...sourceFiles(join(SRC, 'features')),
  ...sourceFiles(join(SRC, 'views')),
  join(SRC, 'styles', 'legacy.css'),
];

// Each rule: a pattern the kit must never contain, and why.
const BANNED: readonly [RegExp, string][] = [
  [/#[0-9a-fA-F]{3,8}\b(?![\w-])/, 'raw hex colour: use a token from styles/tokens.css'],
  [
    /\b(?:bg|text|border|ring|fill|stroke|from|to|via|outline|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/,
    'Tailwind palette colour: use a token class (bg-card, text-ink-2, …)',
  ],
  [/\b(?:bg|text|border|ring|divide|outline)-(?:black|white)(?![\w-])/, 'raw black or white: use a token (bg-card, text-ink, border-line) so dark mode follows'],
  [/\bbg-gradient-|\bbg-linear-|\bbg-radial-|\bbg-conic-/, 'gradient: the product look has none (DIRECTION 10)'],
  [/\btransition-all\b/, 'transition-all: name the properties that move'],
  [/\banimate-(?:pulse|ping|bounce)\b/, 'attention-seeking animation (DIRECTION 6)'],
  [/\bhover:scale-|\bhover:-translate-y/, 'hover lift or zoom (DIRECTION 10)'],
  [
    /(?<=[\s"'`:])-?(?:p|px|py|pt|pb|pl|pr|ps|pe|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|space-x|space-y)-(?:0\.5|1\.5|2\.5|3\.5|5|7|9|11|14|\[(?![^\]]*(?:env\(|vh|var\()[^\]]*\])[^\]]+\])(?![\w.])/,
    'off-scale spacing: use 1, 2, 3, 4, 6, 8, 12 or 16 (4 to 64 px); 10 (40 px) only to clear an icon',
  ],  [/\bbackdrop-blur/, 'glass blur (DIRECTION 10)'],
  [/\bfont-(?:serif|display)\b/, 'second display face: Inter and Geist Mono only'],
  [
    /transition(?:-property)?:[^;]*\b(?:width|height|max-height|top|left|right|bottom|margin|padding)\b|\btransition-\[(?:width|height|max-height|margin|padding|top|left)/,
    'layout transition: animate transform and opacity only (D-motion)',
  ],
  [/\b(?:weight|variant)=["'{]*(?:thin|light|duotone)\b/, 'Phosphor weight other than regular, bold or fill'],
];

describe('anti-slop source rules (DIRECTION 10)', () => {
  it('finds the kit files', () => {
    expect(KIT_FILES.length).toBeGreaterThan(20);
  });

  for (const [pattern, why] of BANNED) {
    it(`no ${why.split(':')[0]}`, () => {
      const hits = KIT_FILES.flatMap((file) =>
        readFileSync(file, 'utf8')
          .split('\n')
          .flatMap((line, i) => (pattern.test(line) ? [`${file.slice(SRC.length + 1)}:${i + 1}: ${line.trim()}`] : [])),
      );
      expect(hits, why).toEqual([]);
    });
  }

  it('tokens.css is the only place colours are defined', () => {
    const tokenFile = join(SRC, 'styles', 'tokens.css');
    expect(KIT_FILES).not.toContain(tokenFile);
  });
});

describe('one spacing scale (4, 8, 12, 16, 24, 32, 48, 64 px)', () => {
  const SCALE = new Set([0, 1, 4, 8, 12, 16, 24, 32, 48, 64]);
  for (const name of ['tokens.css', 'legacy.css']) {
    it(`${name}: every padding, margin and gap in px is on the scale`, () => {
      const hits = readFileSync(join(SRC, 'styles', name), 'utf8')
        .split('\n')
        .flatMap((line, i) => {
          if (!/^\s*(?:padding|margin|gap|row-gap|column-gap)[a-z-]*\s*:/.test(line)) return [];
          const off = [...line.matchAll(/(-?\d+(?:\.\d+)?)px/g)].map((m) => Math.abs(Number(m[1]))).filter((v) => !SCALE.has(v));
          return off.length > 0 ? [`${name}:${i + 1}: ${line.trim()}`] : [];
        });
      expect(hits).toEqual([]);
    });
  }
});