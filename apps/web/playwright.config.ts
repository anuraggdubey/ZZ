import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: {
    baseURL: 'http://127.0.0.1:4197',
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'pnpm dev --host 127.0.0.1 --port 4197 --strictPort',
    url: 'http://127.0.0.1:4197',
    timeout: 60000,
    reuseExistingServer: false,
  },
})
