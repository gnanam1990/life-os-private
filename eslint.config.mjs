import tseslint from 'typescript-eslint';

const isomorphicPackages = [
  'contracts',
  'core',
  'monid',
  'importers',
  'monitors',
  'app-core',
  'connector-sdk',
  'model',
];
const isomorphicFiles = isomorphicPackages.map((p) => `packages/${p}/src/**/*.ts`);

const nodeBuiltinRestriction = {
  patterns: [
    {
      group: ['node:*', 'fs', 'path', 'os', 'crypto', 'net', 'http', 'https', 'child_process', 'worker_threads', 'stream', 'util', 'buffer', 'events', 'url', 'zlib', 'sqlite'],
      message: 'Isomorphic packages must not import Node built-ins. Use Web Crypto, Uint8Array and injected ports.',
    },
  ],
};

export default tseslint.config(
  {
    ignores: ['**/dist/**', '**/dist-release/**', '**/coverage/**', '**/node_modules/**', '**/renderer/**', 'docs/**', 'e2e/**', 'fixtures/**', 'workers/**', 'apps/mobile/www/**', 'apps/mobile/android/**', 'apps/mobile/ios/**'],
  },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.mjs'],
    rules: {
      'no-console': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['tools/**/*.mjs', 'tools/**/*.ts', 'apps/service/**/*.ts'],
    rules: {
      'no-console': 'off',
    },
  },
  {
    files: [...isomorphicFiles, 'packages/openui-lib/src/server.ts', 'packages/store/src/**/*.ts'],
    ignores: ['packages/store/src/drivers/**'],
    rules: {
      'no-restricted-imports': ['error', nodeBuiltinRestriction],
    },
  },
  {
    files: ['**/__tests__/**/*.ts', '**/*.test.ts', '**/*.test.mjs'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
);
