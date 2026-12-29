import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  workers: 2,
  use: {
    baseURL: "http://127.0.0.1:4391",
    channel: process.env.CHROME_CHANNEL || undefined,
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1366, height: 768 } } },
    {
      name: "mobile",
      use: {
        viewport: { width: 375, height: 812 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: "npm run start -- -p 4391",
    url: "http://127.0.0.1:4391",
    env: { ITOGI_ACCESS_KEY: "test-only", MAX_REQUESTS: "10" },
  },
});
