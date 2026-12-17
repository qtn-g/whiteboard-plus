import { defineConfig, devices } from '@playwright/test';

const PREVIEW_PORT = 4173;
const PREVIEW_URL = `http://localhost:${PREVIEW_PORT}`;

// The tests run against the production build, so the service worker and the precache are the real ones.
export default defineConfig({
  forbidOnly: true,
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  testDir: 'tests/e2e',
  // A failed test keeps its trace in test-results/, its console included, to open with `npx playwright show-trace`.
  use: { baseURL: PREVIEW_URL, trace: 'retain-on-failure' },
  webServer: {
    command: `npm run build && npm run preview -- --port ${PREVIEW_PORT} --strictPort`,
    reuseExistingServer: false,
    url: PREVIEW_URL,
  },
});
