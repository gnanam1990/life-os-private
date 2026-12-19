// Builds the desktop bundle and renderer before electron-builder packs:
// esbuild compiles src/main.ts and src/preload.ts into dist/, and the web
// app's vite build becomes the renderer the window loads.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(root, '..', '..');
const esbuild = join(repo, 'node_modules', '.bin', 'esbuild');

mkdirSync(join(root, 'dist'), { recursive: true });
execFileSync(esbuild, ['src/main.ts', '--bundle', '--platform=node', '--format=cjs', '--external:electron', '--outfile=dist/main.cjs'], { cwd: root, stdio: 'inherit' });
execFileSync(esbuild, ['src/preload.ts', '--bundle', '--platform=node', '--format=cjs', '--external:electron', '--outfile=dist/preload.cjs'], { cwd: root, stdio: 'inherit' });
execFileSync('pnpm', ['--filter', '@lifeos/app-web', 'build'], { cwd: repo, stdio: 'inherit' });
cpSync(join(repo, 'apps', 'web', 'dist'), join(root, 'renderer'), { recursive: true });
