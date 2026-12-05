import { defineConfig } from "@playwright/test";

// End-to-end checks against a local dev server and a local D1 of their own (`bun run e2e`).
// Not part of `nx test` or CI. The demo data comes from the seed migration.
// The D1 lives in .cloudflare/e2e-state (the `e2e` script recreates it), apart from the one
// `bun run dev` uses, so a run never deletes what was entered by hand.
// Set E2E_PORT when another dev server already holds 5173.
const port = Number(process.env["E2E_PORT"] ?? 5173);
const stateDir = new URL("./.cloudflare/e2e-state", import.meta.url).pathname;
// The stub that stands in for the factory routine (ADR 0054). Set E2E_ROUTINE_PORT when 8791 is taken.
const routinePort = Number(process.env["E2E_ROUTINE_PORT"] ?? 8791);
const routineStubUrl = `http://localhost:${routinePort}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${port}`, viewport: { width: 1280, height: 900 } },
  webServer: [
    {
      command: "mise exec -- bun ./e2e/routine-stub.ts",
      env: { E2E_ROUTINE_PORT: String(routinePort) },
      url: `${routineStubUrl}/health`,
      reuseExistingServer: false,
    },
    {
      // Vite directly, not `bun run dev`: cf starts Vite in a process group of its own, which Playwright
      // cannot stop, so the run would never end.
      command: `mise exec -- node ./node_modules/vite/bin/vite.js --port ${port}`,
      env: {
        LOCAL_STATE_DIR: stateDir,
        FACTORY_ROUTINE_URL: `${routineStubUrl}/fire`,
        FACTORY_ROUTINE_TOKEN: "e2e-routine-token",
      },
      url: `http://localhost:${port}/api/health`,
      // Off by default so a run never tests someone else's server. E2E_REUSE=1 reuses a running one.
      reuseExistingServer: process.env["E2E_REUSE"] === "1",
      timeout: 120_000,
    },
  ],
});
