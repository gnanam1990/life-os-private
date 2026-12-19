#!/usr/bin/env node
// check:isomorphic — bundle @lifeos/app-core for a browser target and fail on any Node import.
import { build } from 'esbuild';

const NODE_BUILTINS = new Set([
  'fs', 'path', 'os', 'crypto', 'net', 'http', 'https', 'child_process', 'worker_threads',
  'stream', 'util', 'buffer', 'events', 'url', 'zlib', 'sqlite', 'process', 'timers',
]);

const plugin = {
  name: 'reject-node-builtins',
  setup(b) {
    b.onResolve({ filter: /^node:/ }, (args) => ({
      path: args.path,
      namespace: 'node-builtin',
    }));
    for (const name of NODE_BUILTINS) {
      b.onResolve({ filter: new RegExp(`^${name}$`) }, (args) => ({
        path: args.path,
        namespace: 'node-builtin',
      }));
    }
    b.onLoad({ filter: /.*/, namespace: 'node-builtin' }, (args) => {
      throw new Error(`Node built-in import "${args.path}" is not allowed in isomorphic packages`);
    });
  },
};

try {
  for (const entryPoint of ['packages/app-core/src/index.ts', 'packages/connector-sdk/src/index.ts']) {
    await build({
      entryPoints: [entryPoint],
      bundle: true,
      platform: 'browser',
      write: false,
      logLevel: 'silent',
      plugins: [plugin],
    });
  }
  console.log('check:isomorphic passed — isomorphic packages bundle for browser with no Node import');
} catch (error) {
  console.error('check:isomorphic failed');
  console.error(error.message ?? error);
  process.exit(1);
}

export {};
