import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

export default defineConfig({
  testDir: "./browser",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 15_000,
  reporter: [["list"], ["json", { outputFile: fileURLToPath(new URL("../../test-results/regressoes-browser.json", import.meta.url)) }]],
  outputDir: "../../test-results/regressoes",
  use: { browserName: "chromium", locale: "en-US", timezoneId: "America/Maceio", trace: "retain-on-failure" },
});
