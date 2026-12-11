import { defineConfig } from 'vitest/config';

/** End-to-end tests against a running server: `E2E_BASE_URL=http://localhost:8787/api npm run test:e2e`. */
export default defineConfig({
  test: {
    include: ['tests/e2e/**/*.e2e.ts'],
    environment: 'node',
    testTimeout: 60_000,
  },
});
