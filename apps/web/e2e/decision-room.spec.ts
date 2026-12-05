import { expect, type PlaywrightWorkerArgs, test } from "@playwright/test";

// The demo path, against the demo data from the seed migration (`bun run e2e` recreates its own local D1).
// The run starts from a reset database, so deciding here is safe.
const screenshotDir = new URL("../../../tmp/", import.meta.url).pathname;

// Deciding changes what the other screens show, so the demo starts over before and after.
const resetDemo = async (playwright: PlaywrightWorkerArgs["playwright"]) => {
  const api = await playwright.request.newContext({
    baseURL: test.info().project.use.baseURL ?? "",
  });
  expect((await api.post("/api/demo/reset")).ok()).toBe(true);
  await api.dispose();
};
test.beforeAll(async ({ playwright }) => resetDemo(playwright));
test.afterAll(async ({ playwright }) => resetDemo(playwright));

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("locale")) localStorage.setItem("locale", "ja");
  });
});

test("the demo path: open an initiative, compare, agree, copy the prompt, see it in the ledger", async ({
  page,
}) => {
  await page.goto("/signals");
  await page
    .locator('[data-initiative-id="instant-ai-answer"]')
    .getByRole("link", { name: "Decision room で見る →" })
    .click();
  await expect(page).toHaveURL(/\/decision-room\/instant-ai-answer$/);

  // The evidence, the options with their scores, and the Gate.
  await expect(page.getByRole("heading", { name: "AI がその場で回答" })).toBeVisible();
  await expect(page.getByText("根拠(3 件)")).toBeVisible();
  const cards = page.locator("[data-candidate-id]");
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toContainText("480.0");
  await expect(cards.nth(1)).toContainText("144.0");
  await expect(cards.nth(2)).toContainText("120.0");
  await expect(page.getByText("★ 最高点")).toHaveCount(1);
  await expect(page.locator('[data-gate][data-passed="true"]')).toHaveCount(4);
  await page.screenshot({ path: `${screenshotDir}decision-room-ja.png`, fullPage: true });

  // The same screen in English: the texts and the demo data change, the scores do not.
  await page.getByRole("button", { name: "EN" }).click();
  await expect(page.getByText("Compare the options")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Instant AI answers" })).toBeVisible();
  await expect(cards.nth(0)).toContainText("480.0");
  await page.screenshot({ path: `${screenshotDir}decision-room-en.png`, fullPage: true });
  await page.getByRole("button", { name: "日本語" }).click();
  await expect(page.getByText("案の比較")).toBeVisible();

  // Choose the best option on its card (the form follows), fill in the decision and agree.
  await cards
    .nth(0)
    .getByRole("button", { name: /^A「.+」に決める$/ })
    .click();
  await expect(cards.nth(0)).toHaveAttribute("data-chosen", "true");
  await expect(page.getByRole("radio", { name: /^A「.+」を採用する$/ })).toBeChecked();
  await page.screenshot({ path: `${screenshotDir}decision-room-chosen.png`, fullPage: true });
  await expect(page.getByText(/→ 既存を活かす/)).toBeVisible();
  await page.getByLabel("理由").fill("操作が 7 回から 2 回に減る");
  await page.getByLabel("決めた人").fill("taiki");
  await page.getByLabel("合意した日程").fill("2026-12-19");
  await page.getByLabel("成果を判定する日").fill("2027-01-16");
  await page.getByRole("button", { name: "合意する" }).click();

  // The prompt has the decision's number; copying puts exactly that text on the clipboard.
  // The seed holds LB-1 to LB-4, so this one is LB-5.
  const prompt = page.getByTestId("prompt");
  await expect(prompt).toContainText("[LB-5]");
  await expect(page.getByText("決定 LB-5")).toBeVisible();
  await page.getByRole("button", { name: "コピー" }).click();
  await expect(page.getByText("コピーしました")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(await prompt.innerText());
  expect(copied).toContain("[LB-5]");

  // The arrow beside it lists the desktop apps the prompt can be opened in.
  await page.getByRole("button", { name: "アプリで開く" }).click();
  await expect(page.getByRole("menuitem")).toHaveText([
    "Codex で開く",
    "Claude で開く",
    "Cursor で開く",
  ]);
  await page.keyboard.press("Escape");
  await page.screenshot({ path: `${screenshotDir}decision-room-agreed.png`, fullPage: true });

  // The ledger lists the decision.
  await page.getByRole("link", { name: "記録" }).click();
  await expect(page).toHaveURL(/\/ledger$/);
  const row = page.locator('li[data-decision-id="LB-5"]');
  await expect(row).toContainText("AI がその場で回答");
  await expect(row).toContainText("既存を活かす");
  await expect(row).toContainText("taiki");
  await expect(row).toContainText("根拠 3 件 · RICE 480.0 · 理由つき");
  await page.screenshot({ path: `${screenshotDir}ledger.png`, fullPage: true });
});

test("a small trial can be chosen once an option is, and 'don't build' has no prompt", async ({
  page,
}) => {
  await page.goto("/decision-room/instant-ai-answer");

  const trial = page.getByRole("checkbox", { name: "小さく試す" });
  await expect(trial).toHaveAttribute("aria-disabled", "true");
  await page.getByRole("radio", { name: /^B「.+」を採用する$/ }).click();
  await trial.click();
  await expect(trial).toBeChecked();
  await expect(page.getByText(/→ 小さく試す/)).toBeVisible();

  await page.getByRole("radio", { name: "作らない" }).click();
  await expect(page.getByLabel("合意した日程")).toHaveCount(0);
  await page.getByLabel("理由").fill("いまは作らない");
  await page.getByLabel("決めた人").fill("taiki");
  await page.getByRole("button", { name: "作らないと決める" }).click();

  await expect(page.getByText("決定 LB-6")).toBeVisible();
  await expect(page.getByText("「作らない」の決定には、プロンプトはありません。")).toBeVisible();
  await expect(page.getByRole("button", { name: "コピー" })).toHaveCount(0);
});

test("an initiative without the Gate cannot be agreed", async ({ page }) => {
  await page.goto("/decision-room/transfer-handoff-memo");
  await expect(page.locator('[data-gate][data-passed="false"]').first()).toBeVisible();
  await expect(page.getByRole("note")).toContainText("足りない確認");
  await expect(page.getByRole("button", { name: "合意する" })).toBeDisabled();
  await page.screenshot({ path: `${screenshotDir}decision-room-blocked.png`, fullPage: true });
});
