import { defineConfig, devices } from "@playwright/test"
import * as dotenv from "@dotenvx/dotenvx"

// .env.test.local is an optional gitignored overlay for secrets — first file wins.
const ENV = dotenv.config({
  path: [".env.test.local", ".env.test"],
  ignore: ["MISSING_ENV_FILE"],
  quiet: true,
}).parsed
if (!ENV?.NEXT_PUBLIC_APP_URL) {
  throw new Error(
    ".env.test is missing or incomplete (NEXT_PUBLIC_APP_URL is required). It is committed to the repo — restore it from git."
  )
}
// E2E target origin. CI has no portless: it builds and serves on the fixed
// NEXT_PUBLIC_APP_URL (http://localhost:3000 from .env.test). Locally, when the
// dev server runs behind portless, PORTLESS_URL holds the stable HTTPS
// .localhost origin the proxy serves on a random internal port — point tests
// there and reuse the already-running dev server (see reuseExistingServer) so
// they never fight over port 3000. Falls back to NEXT_PUBLIC_APP_URL when
// portless isn't in the environment.
const APP_URL = process.env.CI
  ? ENV.NEXT_PUBLIC_APP_URL
  : (process.env.PORTLESS_URL ?? ENV.NEXT_PUBLIC_APP_URL)

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: "./tests",
  // Look for files with the .spec.js or .e2e.js extension
  testMatch: "*.@(spec|e2e).?(c|m)[jt]s?(x)",
  // Timeout per test
  timeout: 30 * 1000,
  // Fail the build on CI if you accidentally left test.only in the source code.
  forbidOnly: !!process.env.CI,
  // Reporter to use. See https://playwright.dev/docs/test-reporters
  reporter: process.env.CI ? "github" : "list",

  expect: {
    // Set timeout for async expect matchers
    timeout: 15 * 1000,
  },

  // Run your local dev server before starting the tests:
  // https://playwright.dev/docs/test-advanced#launching-a-development-web-server-during-the-tests
  webServer: {
    // Locally, reuse takes precedence: if a portless dev server is already up
    // (the normal case) this command never runs. It's only the fallback when
    // nothing is serving APP_URL yet — `portless` starts the dev server under
    // the name in portless.json (→ that project's .localhost host).
    command: process.env.CI ? "pnpm start" : "pnpm exec portless",
    url: APP_URL,
    timeout: 60 * 1000,
    reuseExistingServer: !process.env.CI,
    // portless serves HTTPS via a locally-trusted CA; let the readiness probe
    // accept it (disabled in CI, which is plain HTTP).
    ignoreHTTPSErrors: !process.env.CI,
    gracefulShutdown: { signal: "SIGTERM", timeout: 2 * 1000 },
  },

  // Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions.
  use: {
    // Use baseURL so to make navigations relative.
    // More information: https://playwright.dev/docs/api/class-testoptions#test-options-base-url
    baseURL: APP_URL,

    // Trust portless's local CA in the browser too (local HTTPS dev server).
    ignoreHTTPSErrors: !process.env.CI,

    // Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer
    trace: process.env.CI ? "on" : "retain-on-failure",

    // Record videos when retrying the failed test.
    video: process.env.CI ? "retain-on-failure" : undefined,
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    ...(process.env.CI
      ? [
          {
            name: "firefox",
            use: { ...devices["Desktop Firefox"] },
          },
        ]
      : []),
  ],
})
