import { defineConfig } from '@playwright/test';
const port = Number(process.env.PRISMA_TEST_PORT || 5187);
const url = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  workers: 2,
  use: {
    baseURL: url,
    viewport: { width: 1280, height: 850 },
    reducedMotion: 'reduce',
    launchOptions: { executablePath: process.env.PRISMA_TEST_CHROMIUM || undefined },
  },
  webServer: {
    command: 'npm run build && node server/start.mjs',
    url,
    env: {
      PORT: String(port),
      PRISMA_DB: ':memory:',
      PRISMA_OPEN_SCHOOLS: '1',
      PRISMA_SECURE_COOKIE: '0',
    },
    reuseExistingServer: false,
    timeout: 120000,
  },
});
