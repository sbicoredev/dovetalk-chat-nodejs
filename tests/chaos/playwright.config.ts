import { defineConfig } from "@playwright/test";

/**
 * Chaos experiments: they kill and restart services of the stack (API, worker, Postgres, Redis,
 * storage) under live users. Start the stack first with
 * `docker compose --profile app up -d --build`, then run `pnpm --filter @dovetalk/chaos test:chaos`.
 *
 * They are a package of their own, apart from tests/e2e, because they must run after the
 * end-to-end tests (which need every service up) and one at a time. See support/control.ts.
 */
export default defineConfig({
  testDir: "./experiments",
  testMatch: "**/*.spec.ts",
  // Restarting a service takes a while, and a test may do it twice.
  timeout: 240_000,
  expect: { timeout: 10_000 },
  // Each experiment stops and starts the stack's services, so they cannot overlap.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: process.env.E2E_CHROMIUM_PATH
      ? { executablePath: process.env.E2E_CHROMIUM_PATH }
      : {},
  },
  projects: [{ name: "chaos", use: { browserName: "chromium" } }],
});
