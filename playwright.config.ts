import { defineConfig, devices } from '@playwright/test'

// end to end test: one table tab and three phone tabs playing over BroadcastChannel, no backend needed
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:5174', ...devices['Desktop Chrome'] },
  webServer: {
    command: 'npx vite --port 5174 --strictPort',
    url: 'http://localhost:5174',
    env: { VITE_ROOMS: 'local' },
    reuseExistingServer: false,
  },
})
