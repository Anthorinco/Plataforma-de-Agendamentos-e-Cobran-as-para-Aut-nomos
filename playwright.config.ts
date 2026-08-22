import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./testes/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry",
    storageState: process.env.PLAYWRIGHT_STORAGE_STATE,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !process.env.CI,
    env: {
      ...process.env,
      ORIGEM_HMAC_SECRET:
        process.env.ORIGEM_HMAC_SECRET?.trim() ||
        "segredo-exclusivo-dos-testes-e2e-locais",
    },
  },
});
