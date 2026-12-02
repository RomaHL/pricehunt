import { defineConfig, devices } from '@playwright/test';

const API_HEALTH_URL = 'http://localhost:5080/api/health';
const CLIENT_URL = 'http://localhost:4200';
const SERVER_START_TIMEOUT_MS = 180_000;
const isCi = !!process.env['CI'];

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: false,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  reporter: isCi ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: CLIENT_URL,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'dotnet run --project ../server/PriceHunt.Api',
      url: API_HEALTH_URL,
      reuseExistingServer: true,
      timeout: SERVER_START_TIMEOUT_MS,
    },
    {
      command: 'npm start',
      url: CLIENT_URL,
      reuseExistingServer: true,
      timeout: SERVER_START_TIMEOUT_MS,
    },
  ],
});
