import { defineConfig, devices } from '@playwright/test';

// Runs against the production build served with production routing rules
// (scripts/serve-dist.mjs). `npm test` builds first.
const port = process.env.PORT ?? '4174';

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}`,
    reducedMotion: 'reduce', // deterministic: no aperture, final states rendered
  },
  webServer: { command: 'node scripts/serve-dist.mjs', url: `http://localhost:${port}/robots.txt`, reuseExistingServer: false },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
