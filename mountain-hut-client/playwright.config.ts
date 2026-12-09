import { defineConfig, devices } from '@playwright/test'

const isCI = !!process.env.CI
const isolated = !!process.env.E2E_CLIENT_PORT
const port = process.env.E2E_CLIENT_PORT ?? '5173'
const baseURL = isolated ? `http://127.0.0.1:${port}` : 'http://localhost:5173'
const shard = process.env.E2E_SHARD_ID

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  forbidOnly: isCI, // fail CI if someone left a test.only
  retries: isCI ? 1 : 0, // one retry in CI for timing hiccups
  workers: 1, // tests share the same database and seats
  outputDir: shard ? `test-results/shard-${shard}` : 'test-results',
  reporter: isCI
    ? [['github'], ['html', { open: 'never', outputFolder: shard ? `playwright-report/shard-${shard}` : 'playwright-report' }]]
    : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: isolated ? `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort` : 'npm run dev',
    url: baseURL,
    reuseExistingServer: !isCI && !isolated,
    timeout: 120_000,
  },
})