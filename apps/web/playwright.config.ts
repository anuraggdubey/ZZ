import { defineConfig } from '@playwright/test'

const liveUrl = process.env.ZZ_LIVE_URL
export default defineConfig({
  testDir: './tests',
  // Public matchmaking tests submit real scores. Use an isolated database
  // for those tests, and keep ordinary deployment smoke tests friendly.
  testMatch:
    liveUrl && !process.env.ZZ_TEST_RANKED
      ? '**/live.spec.ts'
      : liveUrl
        ? ['**/live.spec.ts', '**/quick.spec.ts']
        : '**/*.spec.ts',
  use: {
    baseURL: liveUrl || 'http://127.0.0.1:4197',
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    reducedMotion: 'reduce',
  },
  webServer: liveUrl
    ? undefined
    : {
        command: 'pnpm dev --host 127.0.0.1 --port 4197 --strictPort',
        url: 'http://127.0.0.1:4197',
        timeout: 60000,
        reuseExistingServer: false,
      },
})
