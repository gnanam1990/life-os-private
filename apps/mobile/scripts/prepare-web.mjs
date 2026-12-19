#!/usr/bin/env node
import { cp, copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const mobileRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function defaultPaths() {
  return {
    webDist: resolve(mobileRoot, '../web/dist'),
    outDir: join(mobileRoot, 'www'),
    bootFile: join(mobileRoot, 'dist/mobile-boot.js'),
  };
}

export async function prepareMobileWeb(paths = defaultPaths()) {
  const { webDist, outDir, bootFile } = paths;
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  await cp(webDist, outDir, { recursive: true });
  await copyFile(bootFile, join(outDir, 'mobile-boot.js'));
  await mkdir(join(outDir, 'runners'), { recursive: true });
  await copyFile(join(mobileRoot, 'runners/background.js'), join(outDir, 'runners/background.js'));

  const indexPath = join(outDir, 'index.html');
  const index = await readFile(indexPath, 'utf8');
  const marker = '<script type="module"';
  const at = index.indexOf(marker);
  if (at < 0) throw new Error('web bundle entry script not found');
  const injection = '<script src="/mobile-boot.js"></script>';
  await writeFile(indexPath, `${index.slice(0, at)}${injection}${index.slice(at)}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await prepareMobileWeb();
}
