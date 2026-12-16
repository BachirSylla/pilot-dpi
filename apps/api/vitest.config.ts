import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    root: './',
    projects: [
      {
        extends: true,
        test: { name: 'unitaires', include: ['src/**/*.spec.ts'] },
      },
      {
        // Intégration : API complète + PostgreSQL de test (base <nom>_test, créée et migrée au besoin)
        extends: true,
        test: {
          name: 'integration',
          include: ['test/**/*.e2e-spec.ts'],
          globalSetup: ['test/preparer-base.ts'],
          setupFiles: ['test/env-test.ts'],
          fileParallelism: false,
          hookTimeout: 60_000,
          testTimeout: 30_000,
        },
      },
    ],
  },
});
