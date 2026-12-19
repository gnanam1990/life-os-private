// Builds the desktop bundle and renderer before electron-builder packs:
// esbuild compiles src/main.ts and src/preload.ts into dist/, and the web
// app's vite build becomes the renderer the window loads.
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { cpSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(root, '..', '..');
const esbuild = join(repo, 'node_modules', '.bin', 'esbuild');

mkdirSync(join(root, 'dist'), { recursive: true });
// Shell invocation: on Windows the .bin shims and pnpm are cmd scripts that
// execFileSync cannot launch without one.
const shell = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit', shell: true });
shell(`"${esbuild}" src/main.ts --bundle --platform=node --format=cjs --external:electron --external:better-sqlite3 --outfile=dist/main.cjs`, root);
shell(`"${esbuild}" src/preload.ts --bundle --platform=node --format=cjs --external:electron --outfile=dist/preload.cjs`, root);
shell('pnpm --filter @lifeos/app-web exec vite build --base=./', repo);
cpSync(join(repo, 'apps', 'web', 'dist'), join(root, 'renderer'), { recursive: true });

// better-sqlite3 is a native module: the binding pnpm built targets the Node
// ABI, and Electron's ABI differs. Rebuild it against the installed Electron
// or the main process cannot open a vault. electron-builder repeats this at
// packaging time for installers.
const require_ = createRequire(join(root, 'package.json'));
const electronVersion = require_('electron/package.json').version;
const rebuildBin = join(root, 'node_modules', '@electron', 'rebuild', 'lib', 'cli.js');
// better-sqlite3 enters through @lifeos/store, so resolve it from there.
const storeRequire = createRequire(join(repo, 'packages', 'store', 'package.json'));
const sqliteDir = dirname(storeRequire.resolve('better-sqlite3/package.json'));
// electron-rebuild wants a project root with package.json + node_modules;
// pnpm's store layout has neither. Stage one: a real symlink means the rebuilt
// binding lands in the shared store copy the app resolves at runtime.
const staging = join(root, 'native-staging');
mkdirSync(join(staging, 'node_modules'), { recursive: true });
writeFileSync(join(staging, 'package.json'), '{"name":"desktop-native-staging","private":true,"dependencies":{"better-sqlite3":"13.2.0"}}\n');
const stagedLink = join(staging, 'node_modules', 'better-sqlite3');
rmSync(stagedLink, { force: true });
symlinkSync(sqliteDir, stagedLink, process.platform === 'win32' ? 'junction' : 'dir');
shell(
  `"${process.execPath}" "${rebuildBin}" --module-dir "${staging}" --only better-sqlite3 --version "${electronVersion}" --force`,
  root,
);
