import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const port = 3100;
// Every run starts with its own empty database.
const databasePath = join(tmpdir(), `todo-e2e-${Date.now()}`, 'todo.db');
// Optional: use an already installed Chromium instead of the downloaded one.
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;
const launchOptions = executablePath ? { executablePath } : {};

// The setup project signs in once; every other test starts with this session.
const storageState = 'test-results/session.json';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  // The app starts in the language of the browser, and the tests read German.
  use: { baseURL: `http://127.0.0.1:${port}`, launchOptions, locale: 'de-DE' },
  projects: [
    { name: 'setup', testMatch: 'sign-in.setup.ts' },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], storageState },
      dependencies: ['setup'],
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], storageState },
      dependencies: ['setup'],
    },
  ],
  webServer: {
    command: 'npm run build && node tests/e2e/seed.ts && npm start',
    url: `http://127.0.0.1:${port}/api/health`,
    env: {
      NODE_ENV: 'production',
      PORT: String(port),
      HOST: '127.0.0.1',
      DATABASE_PATH: databasePath,
    },
    reuseExistingServer: false,
  },
});
