import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: "http://127.0.0.1:3140",
    channel: process.env.BROWSER_CHANNEL || "chrome",
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3140",
    url: "http://127.0.0.1:3140",
    reuseExistingServer: true,
    timeout: 120000,
  },
});
