import { defineConfig, devices } from "@playwright/test";
const port = process.env.E2E_PORT;
if (!port || !process.env.DATABASE_URL?.startsWith("postgresql://postgres:"))
  throw new Error("请运行 pnpm test:e2e");
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: "./tests",
  testMatch: "*.spec.ts",
  workers: 1,
  timeout: 45000,
  reporter: "list",
  use: { baseURL, screenshot: "only-on-failure", actionTimeout: 7000 },
  projects: [
    {
      name: "Chrome",
      testIgnore: "mobile.spec.ts",
      use: { channel: process.env.CHROME_CHANNEL ?? "chrome" },
    },
    {
      name: "WebKit",
      testMatch: "mobile.spec.ts",
      use: { ...devices["iPhone 13"], browserName: "webkit" },
    },
  ],
  webServer: {
    command: `pnpm exec next start -H 127.0.0.1 -p ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    stdout: "pipe",
  },
});
