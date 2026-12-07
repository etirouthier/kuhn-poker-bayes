import { defineConfig, devices } from '@playwright/test'

// vite preview sert dist/ sous la base /kuhn-poker-bayes/ : le test prouve le sous-chemin, pas la racine.
// 127.0.0.1 explicite : vite preview lie sinon localhost en IPv6 seul (meme cause que check:dist).
const ORIGIN = 'http://127.0.0.1:4173'
const BASE_URL = `${ORIGIN}/kuhn-poker-bayes/`

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  retries: 0,
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
  },
  use: {
    baseURL: BASE_URL,
    locale: 'fr-FR',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    // Pixel 7 est un appareil Chromium : un seul moteur a installer en CI.
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
})
