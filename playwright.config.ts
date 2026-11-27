import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end specs, one run per deployment. `BASE_URL` is the site under test: the Vercel preview in
 * `.github/workflows/e2e.yml`, or the hosted demo / a local `next start` when run by hand
 * (`npm run e2e`). Specs that change data are tagged `@writes`; `npm run e2e -- --grep-invert @writes`
 * leaves them out. The nightly demo reset puts the data back (docs/demo.md).
 */
const baseURL = process.env.BASE_URL ?? "http://localhost:3000";

// A Vercel preview behind Deployment Protection needs this header on every request.
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    ...(bypass ? { extraHTTPHeaders: { "x-vercel-protection-bypass": bypass } } : {}),
  },
  // Desktop only: the specs read the stock table, which the phone layout swaps for cards.
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"] } }],
});
