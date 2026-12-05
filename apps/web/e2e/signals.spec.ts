import { expect, test } from "@playwright/test";

// Runs against the demo data from the seed migration (`bun run e2e` recreates its own local D1).
const screenshotDir = new URL("../../../tmp/", import.meta.url).pathname;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("locale")) localStorage.setItem("locale", "ja");
  });
});

const initiativeIds = (page: import("@playwright/test").Page) =>
  page
    .locator("[data-initiative-id]")
    .evaluateAll((items) => items.map((item) => item.getAttribute("data-initiative-id")));

test("/signals shows the voices and the initiatives in the API's order", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/signals$/);
  await expect(page.locator("[data-signal-id]")).toHaveCount(16);

  // The screen shows the order the API returns, not one of its own.
  const api = await request.get("/api/initiatives?locale=ja");
  const expected = (await api.json()).initiatives.map((item: { id: string }) => item.id);
  await expect(page.locator("[data-initiative-id]").first()).toBeVisible();
  expect(await initiativeIds(page)).toEqual(expected);
  expect(expected[0]).toBe("instant-ai-answer");
  await expect(
    page.locator('[data-initiative-id="instant-ai-answer"]').getByText("480.0"),
  ).toBeVisible();
});

test("the EN / 日本語 switch changes the texts and the demo data, not the scores", async ({
  page,
}) => {
  await page.goto("/signals");
  await expect(page.getByRole("heading", { name: "シグナル" })).toBeVisible();
  await expect(page.getByText("AI がその場で回答").first()).toBeVisible();
  await page.screenshot({ path: `${screenshotDir}signals-ja.png`, fullPage: true });

  await page.getByRole("button", { name: "EN" }).click();
  await expect(page.getByRole("heading", { name: "Signals" })).toBeVisible();
  await expect(page.getByText("Instant AI answers").first()).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.locator('[data-initiative-id="instant-ai-answer"]').getByText("480.0"),
  ).toBeVisible();
  await page.screenshot({ path: `${screenshotDir}signals-en.png`, fullPage: true });

  // The choice is kept across a reload.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Signals" })).toBeVisible();
});

test("an initiative opens its Decision room", async ({ page }) => {
  await page.goto("/signals");
  await page
    .locator('[data-initiative-id="instant-ai-answer"]')
    .getByRole("link", { name: "Decision room で見る →" })
    .click();
  await expect(page).toHaveURL(/\/decision-room\/instant-ai-answer$/);
  await expect(page.getByRole("heading", { name: "AI がその場で回答" })).toBeVisible();
});

test("choosing an initiative highlights its voices and the URL remembers it", async ({ page }) => {
  await page.goto("/signals");
  await page.getByRole("button", { name: "AI がその場で回答" }).click();
  await expect(page).toHaveURL(/\/signals\?initiative=instant-ai-answer$/);
  await expect(page.locator('[data-signal-id][data-active="true"]')).toHaveCount(3);
});

test("the reset button asks before it deletes anything", async ({ page }) => {
  await page.goto("/signals");
  await page.getByRole("button", { name: "デモデータをリセット" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByText("すべての決定を削除して、最初の状態に戻します。")).toBeVisible();
  await dialog.getByRole("button", { name: "キャンセル" }).click();
  await expect(dialog).toBeHidden();
});
