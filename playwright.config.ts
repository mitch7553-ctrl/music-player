import { defineConfig } from '@playwright/test'
const url = 'http://127.0.0.1:56145'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.e2e.ts',
  timeout: 60000,
  use: { baseURL: url, channel: process.env.CHROME_CHANNEL || undefined },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 56145 --strictPort',
    url,
    reuseExistingServer: false,
  },
})
