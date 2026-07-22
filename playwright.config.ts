import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end suite. Requires PostgreSQL (DATABASE_URL) with migrations
 * applied; the dev server is started automatically. CHROMIUM_PATH lets the
 * suite reuse a system Chromium instead of downloading browsers.
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  use: {
    baseURL: process.env.APP_URL ?? "http://localhost:3100",
    trace: "retain-on-failure",
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : undefined,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev -- --port 3100",
    url: "http://localhost:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      APP_URL: "http://localhost:3100",
      DISABLE_RATE_LIMIT: "1",
    },
  },
});
