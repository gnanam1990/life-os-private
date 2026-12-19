// Renders every app icon, favicon and splash from the two brand SVGs in assets/brand, so the
// icons rebuild from the vector whenever the mark changes: `pnpm brand:icons`.
// mark.svg is the LO monogram in currentColor on a 64 box; icon.svg is that mark in white on
// the #0a0a0a rounded square. Writes PNG and ICO files for web, desktop, Android and iOS.

import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BRAND = join(ROOT, 'assets', 'brand');
const INK = '#0a0a0a';
const WHITE = '#ffffff';

/** The inner shapes of mark.svg, so they can be placed on any canvas. */
export function markShapes(svg) {
  const match = /<svg[^>]*>([\s\S]*)<\/svg>/.exec(svg);
  if (match === null) throw new Error('mark.svg has no <svg> element');
  return match[1].trim();
}

/** A square canvas with an optional background shape and the mark scaled into `markSize`. */
export function composeIcon({ shapes, size, markSize, background, shape, colour = WHITE }) {
  const scale = markSize / 64;
  const offset = (size - markSize) / 2;
  const bg =
    background === undefined
      ? ''
      : shape === 'circle'
        ? `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="${background}"/>`
        : shape === 'rounded'
          ? `<rect width="${size}" height="${size}" rx="${(size * 14) / 64}" fill="${background}"/>`
          : `<rect width="${size}" height="${size}" fill="${background}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none">${bg}<g transform="translate(${offset} ${offset}) scale(${scale})" color="${colour}">${shapes}</g></svg>`;
}

/** A splash: the mark centred on the ink background at a fixed share of the short side. */
export function composeSplash({ shapes, width, height }) {
  const markSize = Math.round(Math.min(width, height) * 0.22);
  const scale = markSize / 64;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none"><rect width="${width}" height="${height}" fill="${INK}"/><g transform="translate(${(width - markSize) / 2} ${(height - markSize) / 2}) scale(${scale})" color="${WHITE}">${shapes}</g></svg>`;
}

export function renderPng(svg, width) {
  return new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();
}

/** An ICO file holding one PNG per size (valid from Windows Vista on). */
export function buildIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const entries = [];
  let offset = 6 + 16 * pngs.length;
  for (const { size, data } of pngs) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(entry);
  }
  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]);
}

function write(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}

const ANDROID_DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const ANDROID_SPLASH = {
  'drawable': [480, 320],
  'drawable-land-mdpi': [480, 320],
  'drawable-land-hdpi': [800, 480],
  'drawable-land-xhdpi': [1280, 720],
  'drawable-land-xxhdpi': [1600, 960],
  'drawable-land-xxxhdpi': [1920, 1280],
  'drawable-port-mdpi': [320, 480],
  'drawable-port-hdpi': [480, 800],
  'drawable-port-xhdpi': [720, 1280],
  'drawable-port-xxhdpi': [960, 1600],
  'drawable-port-xxxhdpi': [1280, 1920],
};

export function renderAll(root = ROOT) {
  const shapes = markShapes(readFileSync(join(BRAND, 'mark.svg'), 'utf8'));
  const rounded = (size) => composeIcon({ shapes, size, markSize: size * 0.8, background: INK, shape: 'rounded' });
  const square = (size) => composeIcon({ shapes, size, markSize: size * 0.72, background: INK, shape: 'square' });

  // Web: the SVGs as they are, plus PNG favicons and the Apple touch icon (iOS rounds it).
  const web = join(root, 'apps', 'web', 'public');
  for (const name of ['mark.svg', 'icon.svg']) copyFileSync(join(BRAND, name), join(web, 'brand', name));
  copyFileSync(join(BRAND, 'icon.svg'), join(web, 'favicon.svg'));
  write(join(web, 'favicon-32.png'), renderPng(rounded(32), 32));
  write(join(web, 'favicon-16.png'), renderPng(rounded(16), 16));
  write(join(web, 'apple-touch-icon.png'), renderPng(square(180), 180));

  // Desktop: electron-builder reads build/icon.ico (Windows) and build/icon.png (mac, Linux).
  const desktop = join(root, 'apps', 'desktop');
  const icoSizes = [16, 24, 32, 48, 64, 128, 256];
  write(join(desktop, 'build', 'icon.ico'), buildIco(icoSizes.map((size) => ({ size, data: renderPng(rounded(size), size) }))));
  write(join(desktop, 'build', 'icon.png'), renderPng(rounded(1024), 1024));
  write(join(desktop, 'tray-icon.png'), renderPng(rounded(64), 64));

  // Android: legacy square and round icons, and the adaptive foreground (mark inside the 66dp
  // safe zone of the 108dp canvas) over an ink background colour.
  const res = join(root, 'apps', 'mobile', 'android', 'app', 'src', 'main', 'res');
  for (const [density, factor] of Object.entries(ANDROID_DENSITIES)) {
    const legacy = 48 * factor;
    const fg = 108 * factor;
    write(join(res, `mipmap-${density}`, 'ic_launcher.png'), renderPng(rounded(legacy), legacy));
    write(join(res, `mipmap-${density}`, 'ic_launcher_round.png'), renderPng(composeIcon({ shapes, size: legacy, markSize: legacy * 0.72, background: INK, shape: 'circle' }), legacy));
    write(join(res, `mipmap-${density}`, 'ic_launcher_foreground.png'), renderPng(composeIcon({ shapes, size: fg, markSize: fg * (56 / 108) }), fg));
  }
  for (const [folder, [width, height]] of Object.entries(ANDROID_SPLASH)) {
    write(join(res, folder, 'splash.png'), renderPng(composeSplash({ shapes, width, height }), width));
  }

  // iOS: one 1024 icon with no transparency (iOS applies its own mask) and the splash set.
  const ios = join(root, 'apps', 'mobile', 'ios', 'App', 'App', 'Assets.xcassets');
  write(join(ios, 'AppIcon.appiconset', 'AppIcon-512@2x.png'), renderPng(square(1024), 1024));
  const splash = renderPng(composeSplash({ shapes, width: 2732, height: 2732 }), 2732);
  for (const name of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) write(join(ios, 'Splash.imageset', name), splash);
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) {
  mkdirSync(join(ROOT, 'apps', 'web', 'public', 'brand'), { recursive: true });
  renderAll();
  process.stdout.write('brand: icons rendered from assets/brand\n');
}
