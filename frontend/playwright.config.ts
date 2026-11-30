import { defineConfig, devices } from "@playwright/test";
const BASE = process.env.E2E_BASE_URL ?? "http://localhost:4173/tinh-tao/";
export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 30_000 },
  workers: 2,
  reporter: [["list"], ["json", { outputFile: "e2e-results.json" }]],
  use: { baseURL: BASE, trace: "retain-on-failure", locale: "vi-VN" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: process.env.E2E_BASE_URL ? undefined : { command: "npx vite preview --port 4173 --strictPort", url: "http://localhost:4173/tinh-tao/", reuseExistingServer: true },
});
