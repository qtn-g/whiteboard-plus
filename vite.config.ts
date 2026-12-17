import { defineConfig } from 'vitest/config';

export default defineConfig({
  oxc: { jsx: { importSource: '@jadis/core', runtime: 'automatic' } },
  // jlib and the app must share one copy of Jadis, or `instanceof` and the JSX types break.
  resolve: { dedupe: ['@jadis/core'] },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/unit/support/setup.ts'],
  },
});
