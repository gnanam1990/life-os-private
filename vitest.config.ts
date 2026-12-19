import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.test.ts', 'packages/*/src/**/*.test.tsx', 'apps/*/src/**/*.test.ts', 'apps/*/src/**/*.test.tsx', 'tools/**/*.test.mjs', 'tools/local-model/__tests__/**/*.test.ts'],
    environment: 'node',
    coverage: {
      enabled: true,
      provider: 'v8',
      include: ['packages/*/src/**/*.ts', 'apps/*/src/**/*.ts'],
      exclude: ['**/__tests__/**'],
      thresholds: {
        'packages/core/src/money/**': { lines: 100, functions: 100, statements: 100, branches: 100 },
        'packages/core/src/engine/**': { lines: 100, functions: 100, statements: 100, branches: 100 },
      },
    },
  },
});
