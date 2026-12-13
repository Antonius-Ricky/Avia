import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://127.0.0.1:${PORT}`;

/**
 * Runs against a production build, so the accessibility results reflect what
 * users actually get rather than dev-mode output.
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // Guards and users are on Android phones, so the mobile viewport is a
      // first-class test target, not an afterthought.
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: {
    command: `npx next start --port ${PORT}`,
    url: baseURL,
    // Never reuse: another app on the port would be tested instead, and a
    // running Avia would get test requests in its queue.
    reuseExistingServer: false,
    env: { AVIA_REQUESTS_FILE: 'test-results/requests.json' },
    timeout: 120_000,
  },
});
