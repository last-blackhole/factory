import { expect, type Locator, type Page, test } from "@playwright/test";

// The use cases of the ontology viewer, in a real browser: sizes, pointer drags and wheel zoom are
// what the screen tests (happy-dom) can't check. The data is the dummy data in the page itself.
const screenshotDir = new URL("../../../tmp/", import.meta.url).pathname;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("locale")) localStorage.setItem("locale", "ja");
  });
  await page.goto("/signals");
  await page
    .getByRole("navigation", { name: "メイン" })
    .getByRole("link", { name: "Space ontology" })
    .click();
  await expect(page).toHaveURL(/\/space-ontology$/);
});

const canvas = (page: Page) => page.getByRole("group", { name: "オブジェクトとつながりの図" });
const node = (page: Page, name: string) => canvas(page).getByRole("button", { name, exact: true });
const sidebar = (page: Page) => page.getByRole("complementary");
const zoom = async (page: Page) =>
  Number((await page.locator("output").textContent())?.replace("%", ""));

const box = async (locator: Locator) => {
  const b = await locator.boundingBox();
  if (!b) throw new Error("not on screen");
  return b;
};
const center = async (locator: Locator) => {
  const b = await box(locator);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const isInside = (
  inner: { x: number; y: number; width: number; height: number },
  outer: typeof inner,
) =>
  inner.x >= outer.x - 1 &&
  inner.y >= outer.y - 1 &&
  inner.x + inner.width <= outer.x + outer.width + 1 &&
  inner.y + inner.height <= outer.y + outer.height + 1;
const dimmed = (locator: Locator) => expect(locator).toHaveClass(/opacity-25/);
const inFocus = (locator: Locator) => expect(locator).not.toHaveClass(/opacity-25/);

test("see the whole ontology at a glance", async ({ page }) => {
  await expect(sidebar(page).getByText("20 / 20")).toBeVisible();
  await expect(canvas(page).getByRole("button")).toHaveCount(20);
  await expect(canvas(page).locator("[data-relation]")).toHaveCount(23);

  // Every object fits in the canvas when the page opens, zoomed out to fit.
  const frame = await box(canvas(page));
  for (const n of await canvas(page).getByRole("button").all()) {
    expect(isInside(await box(n), frame)).toBe(true);
  }
  expect(await zoom(page)).toBeLessThan(100);
  await expect(
    page.getByText("ドラッグで移動・Ctrl/⌘＋スクロールで拡大・クリックで選択"),
  ).toBeVisible();
  await page.screenshot({ path: `${screenshotDir}space-ontology-overview.png` });
});

test("go to an object from the list and see what it is related to", async ({ page }) => {
  await sidebar(page).getByRole("button", { name: "オブジェクトG" }).click();
  const g = node(page, "オブジェクトG");
  await expect(g).toHaveAttribute("aria-pressed", "true");

  // It comes to the middle of the canvas.
  const mid = await center(canvas(page));
  const at = await center(g);
  expect(Math.abs(at.x - mid.x)).toBeLessThan(2);
  expect(Math.abs(at.y - mid.y)).toBeLessThan(2);

  // The related objects stay in focus, the rest fade.
  for (const name of ["オブジェクトB", "オブジェクトF", "オブジェクトI", "オブジェクトL"])
    await inFocus(node(page, name));
  await dimmed(node(page, "オブジェクトA"));

  // Hovering another object explores it without losing the selection.
  await node(page, "オブジェクトA").hover();
  await inFocus(node(page, "オブジェクトD"));
  await dimmed(node(page, "オブジェクトI"));
  await page.mouse.move(mid.x, (await box(canvas(page))).y + 5);
  await inFocus(node(page, "オブジェクトI"));
  await expect(g).toHaveAttribute("aria-pressed", "true");

  // Clicking the background clears it.
  const frame = await box(canvas(page));
  await page.mouse.click(frame.x + 10, frame.y + 10);
  await expect(g).toHaveAttribute("aria-pressed", "false");
  await inFocus(node(page, "オブジェクトA"));
});

test("narrow the diagram down to one object and its neighbors", async ({ page }) => {
  await sidebar(page).getByRole("button", { name: "なし" }).click();
  await expect(canvas(page).getByRole("button")).toHaveCount(0);
  await sidebar(page).getByRole("checkbox", { name: "オブジェクトA" }).click();
  await sidebar(page).getByRole("button", { name: "＋つながり" }).click();
  await expect(sidebar(page).getByText("5 / 20")).toBeVisible();
  await expect(canvas(page).getByRole("button")).toHaveCount(5);
  await expect(canvas(page).locator("[data-relation]")).toHaveCount(4);

  // Hiding one takes its relations with it.
  await sidebar(page).getByRole("checkbox", { name: "オブジェクトF" }).click();
  await expect(node(page, "オブジェクトF")).toHaveCount(0);
  await expect(canvas(page).locator('[data-relation="a->f"]')).toHaveCount(0);

  // "Fit all" brings the smaller diagram back to the middle, at most at 100 %.
  await page.getByRole("button", { name: "全展開" }).click();
  expect(await zoom(page)).toBeLessThanOrEqual(100);
  const frame = await box(canvas(page));
  for (const n of await canvas(page).getByRole("button").all()) {
    expect(isInside(await box(n), frame)).toBe(true);
  }
  await page.screenshot({ path: `${screenshotDir}space-ontology-narrowed.png` });
});

test("find an object by a field and step through the matches", async ({ page }) => {
  const search = page.getByRole("searchbox", { name: "オブジェクト・項目・値を検索" });
  await search.fill("項目4");
  await expect(page.getByTestId("match-count")).toHaveText("0 / 5");
  await search.press("Enter");
  await expect(page.getByTestId("match-count")).toHaveText("1 / 5");
  await expect(node(page, "オブジェクトA")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "次へ" }).click();
  await expect(node(page, "オブジェクトC")).toHaveAttribute("aria-pressed", "true");
  const mid = await center(canvas(page));
  const at = await center(node(page, "オブジェクトC"));
  expect(Math.abs(at.x - mid.x)).toBeLessThan(2);
  await page.getByRole("button", { name: "前へ" }).click();
  await page.getByRole("button", { name: "前へ" }).click();
  await expect(page.getByTestId("match-count")).toHaveText("5 / 5");
  await expect(node(page, "オブジェクトS")).toHaveAttribute("aria-pressed", "true");

  await search.fill("見つからない");
  await expect(page.getByTestId("match-count")).toHaveText("一致なし");
});

test("move objects and the canvas by dragging, and zoom with Ctrl/⌘ + scroll", async ({ page }) => {
  await page.getByRole("button", { name: "全展開" }).click();
  const a = node(page, "オブジェクトA");
  const relation = canvas(page).locator('[data-relation="a->b"] path').first();

  // Drag an object: it moves by the drag, its relation follows, and it is not selected.
  const before = await center(a);
  const lineBefore = await relation.getAttribute("d");
  await page.mouse.move(before.x, before.y);
  await page.mouse.down();
  await page.mouse.move(before.x + 40, before.y + 60, { steps: 5 });
  await page.mouse.up();
  const after = await center(a);
  expect(Math.round(after.x - before.x)).toBe(40);
  expect(Math.round(after.y - before.y)).toBe(60);
  expect(await relation.getAttribute("d")).not.toBe(lineBefore);
  await expect(a).toHaveAttribute("aria-pressed", "false");

  // Drag the background: everything moves together.
  const frame = await box(canvas(page));
  const b = await center(node(page, "オブジェクトB"));
  await page.mouse.move(frame.x + 20, frame.y + 20);
  await page.mouse.down();
  await page.mouse.move(frame.x + 120, frame.y + 70, { steps: 5 });
  await page.mouse.up();
  const b2 = await center(node(page, "オブジェクトB"));
  expect(Math.round(b2.x - b.x)).toBe(100);
  expect(Math.round(b2.y - b.y)).toBe(50);

  // Ctrl + scroll zooms the diagram, not the page; a plain scroll does not zoom.
  const start = await zoom(page);
  const mid = await center(canvas(page));
  await page.mouse.move(mid.x, mid.y);
  await page.mouse.wheel(0, 200);
  expect(await zoom(page)).toBe(start);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -200);
  await page.keyboard.up("Control");
  await expect.poll(() => zoom(page)).toBeGreaterThan(start);
  expect(await page.evaluate(() => window.visualViewport?.scale ?? 1)).toBe(1);

  // The buttons zoom by steps.
  const now = await zoom(page);
  await page.getByRole("button", { name: "拡大" }).click();
  expect(await zoom(page)).toBeGreaterThan(now);
  await page.getByRole("button", { name: "縮小" }).click();
  await page.getByRole("button", { name: "縮小" }).click();
  expect(await zoom(page)).toBeLessThan(now);
});

test("look at the diagram from one role, at one level of detail", async ({ page }) => {
  await page
    .getByRole("group", { name: "立場" })
    .first()
    .getByRole("button", { name: "運営者" })
    .click();
  await inFocus(node(page, "オブジェクトC"));
  await dimmed(node(page, "オブジェクトA"));
  await dimmed(node(page, "オブジェクトD"));
  await page
    .getByRole("group", { name: "立場" })
    .first()
    .getByRole("button", { name: "利用者" })
    .click();
  await inFocus(node(page, "オブジェクトA"));
  await dimmed(node(page, "オブジェクトC"));

  const levels = page.getByRole("group", { name: "詳細度" });
  const c = node(page, "オブジェクトC");
  const standard = (await box(c)).height;
  await expect(c).toContainText("サブタイトルC");
  await expect(c).not.toContainText("項目5");
  await levels.getByRole("button", { name: "全項目" }).click();
  await expect(c).toContainText("項目5");
  expect((await box(c)).height).toBeGreaterThan(standard);
  await levels.getByRole("button", { name: "簡易" }).click();
  await expect(c).toHaveText("オブジェクトC");
  expect((await box(c)).height).toBeLessThan(standard);

  // Relation names: on hover, or all of them.
  await levels.getByRole("button", { name: "標準" }).click();
  await expect(canvas(page).getByText("関係1", { exact: true })).toHaveCount(0);
  await page.getByText("つながりの名前を全部出す").click();
  await expect(canvas(page).getByText("関係23")).toBeVisible();
  await expect(canvas(page).getByText(/^関係\d+$/)).toHaveCount(23);
  await page.screenshot({ path: `${screenshotDir}space-ontology-labels.png` });
});

test("move through the objects with the keyboard and always see which one has the focus", async ({
  page,
}) => {
  // Zoomed in, most objects are off screen.
  for (let i = 0; i < 6; i++) await page.getByRole("button", { name: "拡大" }).click();
  const view = await box(canvas(page));

  const target = node(page, "オブジェクトT");
  await target.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");

  await expect(target).toBeFocused();
  await expect(target.locator("[data-focus-ring]")).toBeVisible();
  await expect.poll(async () => isInside(await box(target), view)).toBe(true);
  // Focus alone does not select.
  await expect(target).toHaveAttribute("aria-pressed", "false");
});
