import { defineConfig, devices } from '@playwright/test';

const demoFailure = process.env.DEMO_FAILURE === '1';

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Kept low on purpose: this is somebody else's public demo site.
  workers: 2,
  grepInvert: demoFailure ? undefined : /@demo-failure/,
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['./src/reporter/run-reporter.ts'],
  ],
  use: {
    baseURL: 'https://demos.bellatrix.solutions',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    actionTimeout: 15_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
});
