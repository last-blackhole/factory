import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { expect, type PlaywrightWorkerArgs, test } from "@playwright/test";

// The use case of ADR 0054, end to end: agree on a decision, start the factory from its screen,
// let the session report its pull request through the MCP server, and see the URL come back.
// A stub that `playwright.config.ts` starts stands in for the Claude Code routine.
const screenshotDir = new URL("../../../tmp/", import.meta.url).pathname;
const routineStub = `http://localhost:${process.env["E2E_ROUTINE_PORT"] ?? 8791}`;
const webDir = new URL("..", import.meta.url).pathname;
const pullRequest = "https://github.com/last-blackhole/factory/pull/9001";

// A workspace key of the MCP server, registered in the e2e D1 the way a person would (ADR 0050).
const key = `lb_${randomBytes(32).toString("base64url")}`;
const registerKey = () => {
  const hash = createHash("sha256").update(key).digest("hex");
  const statement = `INSERT INTO mcp_api_keys (key_hash, workspace, created_at) VALUES ('${hash}', 'e2e', ${Date.now()});`;
  execFileSync(
    "./cf-node.sh",
    [
      "d1",
      "raw",
      "00000000-0000-4000-8000-000000000000",
      "--local",
      "--persist-to",
      ".cloudflare/e2e-state",
      "--sql",
      statement,
    ],
    { cwd: webDir, stdio: "ignore" },
  );
};

const resetDemo = async (playwright: PlaywrightWorkerArgs["playwright"]) => {
  const api = await playwright.request.newContext({
    baseURL: test.info().project.use.baseURL ?? "",
  });
  expect((await api.post("/api/demo/reset")).ok()).toBe(true);
  await api.dispose();
};
test.beforeAll(async ({ playwright }) => {
  await resetDemo(playwright);
  registerKey();
});
test.afterAll(async ({ playwright }) => resetDemo(playwright));

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("locale", "ja"));
});

test("start the factory from the decision, and see the pull request it reports", async ({
  page,
  request,
}) => {
  // Agree on the best option of the invoice approval.
  await page.goto("/decision-room/invoice-approval");
  await page
    .locator("[data-candidate-id]")
    .nth(0)
    .getByRole("button", { name: /^A「.+」に決める$/ })
    .click();
  await page.getByLabel("理由").fill("操作が 7 回から 2 回に減る");
  await page.getByLabel("決めた人").fill("taiki");
  await page.getByLabel("合意した日程").fill("2026-12-19");
  await page.getByLabel("成果を判定する日").fill("2027-01-16");
  await page.getByRole("button", { name: "合意する" }).click();
  const decisionId =
    (await page.locator("[data-decision-id]").getAttribute("data-decision-id")) ?? "";
  expect(decisionId).toMatch(/^LB-\d+$/);

  // The factory card belongs to the decision, and nothing has started yet.
  const factory = page.locator("[data-slot=card]", {
    has: page.locator("[data-slot=card-title]", { hasText: /^factory$/ }),
  });
  await expect(factory.getByText("まだ起動していません。")).toBeVisible();
  const before = (await (await request.get(`${routineStub}/fires`)).json()) as unknown[];

  // Start it: the routine gets the decision's id alone, with the token, and the session shows.
  const start = factory.getByRole("button", { name: "factory を起動" });
  await start.click();
  await expect(factory.getByText("実行中", { exact: true })).toBeVisible();
  await expect(factory.getByRole("link", { name: "セッションを開く" })).toHaveAttribute(
    "href",
    /^https:\/\/claude\.ai\/code\/session_e2e_\d+$/,
  );
  await expect(start).toBeDisabled();
  const fires = (await (await request.get(`${routineStub}/fires`)).json()) as {
    authorization: string | null;
    body: unknown;
  }[];
  expect(fires.slice(before.length)).toEqual([
    { authorization: "Bearer e2e-routine-token", body: { text: decisionId } },
  ]);
  await page.screenshot({ path: `${screenshotDir}factory-run-running.png`, fullPage: true });

  // The session reports its pull request through the MCP server, as the routine's prompt asks.
  const reported = await request.post("/api/mcp", {
    headers: {
      Authorization: `Bearer ${key}`,
      Accept: "application/json, text/event-stream",
    },
    data: {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "report_result",
        arguments: { decisionId, outcome: "completed", pullRequests: [pullRequest] },
      },
    },
  });
  expect(reported.ok()).toBe(true);
  expect(await reported.text()).toContain('\\"ok\\": true');

  // Without a reload: the screen polls while the run is running.
  await expect(factory.getByRole("link", { name: pullRequest })).toHaveAttribute(
    "href",
    pullRequest,
    { timeout: 20_000 },
  );
  await expect(factory.getByText("PR 作成済み", { exact: true })).toBeVisible();
  await expect(start).toBeEnabled();
  await page.screenshot({ path: `${screenshotDir}factory-run-reported.png`, fullPage: true });
});
