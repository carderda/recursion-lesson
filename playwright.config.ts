import { defineConfig } from '@playwright/test'

const url = process.env.LESSON_URL
// Set LESSON_URL to run the same walkthrough against the live site.
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  fullyParallel: true,
  workers: 3,
  use: { baseURL: url ?? 'http://localhost:4173', headless: true },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
  webServer: url ? undefined : { command: 'npm run preview', port: 4173, reuseExistingServer: false },
})
