import { defineConfig, devices } from "@playwright/test";

/**
 * Layout audit in a real browser against the running dev server.
 *   RESEND_API_KEY= npm run dev      (email off)
 *   npm run audit:mobile
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: 4,
  reporter: [["list"]],
  outputDir: process.env.E2E_OUT || "test-results",
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:8080",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [{ name: "mobile", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 } } }],
});
