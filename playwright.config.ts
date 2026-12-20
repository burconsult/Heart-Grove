import { defineConfig, devices } from '@playwright/test';

const inCI = Boolean(process.env.CI);
// Keep smoke tests isolated from the manual review server and unrelated Vite previews.
const port = 41746;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests/smoke',
  timeout: inCI ? 150_000 : 90_000,
  expect: {
    timeout: inCI ? 15_000 : 8_000,
  },
  fullyParallel: true,
  // SwiftShader shares the hosted runner's CPU with the game simulation.
  workers: 1,
  retries: inCI ? 2 : 0,
  reporter: inCI ? 'github' : 'list',
  use: {
    baseURL,
    trace: inCI ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Keep the desktop layout while reducing software rasterization on hosted runners.
        viewport: inCI ? { width: 832, height: 560 } : { width: 960, height: 640 },
        launchOptions: {
          args: ['--use-angle=swiftshader'],
        },
      },
    },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${port} --strictPort --bypass-lock`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
