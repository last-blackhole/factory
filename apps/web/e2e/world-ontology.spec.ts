import { expect, type Locator, type Page, test } from "@playwright/test";
import MODEL_ATLAS from "../../../packages/shared/src/model-atlas.json" with { type: "json" };
import logoSources from "../public/model-atlas-logos/sources.json" with { type: "json" };

const screenshotDir = new URL("../../../tmp/competitor-research/", import.meta.url).pathname;
const canvas = (page: Page) =>
  page.getByRole("group", { name: "先行サービスのオブジェクトと関係" });
const search = (page: Page) =>
  page.getByRole("searchbox", { name: "オントロジー・サービス・オブジェクトを検索" });
const bounds = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Expected the element to have a visible box");
  return box;
};
const inside = (box: { x: number; y: number; width: number; height: number }, frame: typeof box) =>
  box.x >= frame.x - 1 &&
  box.y >= frame.y - 1 &&
  box.x + box.width <= frame.x + frame.width + 1 &&
  box.y + box.height <= frame.y + frame.height + 1;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("locale", "ja"));
  await page.goto("/world-ontology");
  await expect(page.getByRole("heading", { name: "World Ontology" })).toBeVisible();
});

test("fits the model in the canvas and follows a different service to its official sources", async ({
  page,
}) => {
  const frame = await bounds(canvas(page));
  const nodes = canvas(page).getByRole("button");
  expect(await nodes.count()).toBeGreaterThan(0);
  for (const node of await nodes.all()) {
    const box = await bounds(node);
    expect(box.x).toBeGreaterThanOrEqual(frame.x - 1);
    expect(box.y).toBeGreaterThanOrEqual(frame.y - 1);
    expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(frame.y + frame.height + 1);
  }

  await page.getByRole("button", { name: "Zendesk", exact: true }).click();
  await expect(canvas(page).getByRole("button", { name: "Call", exact: true })).toBeVisible();
  const sources = page.getByRole("list", { name: "公式出典" }).getByRole("link");
  expect(await sources.count()).toBeGreaterThan(0);
  for (const source of await sources.all()) {
    expect(new URL((await source.getAttribute("href"))!).hostname).toMatch(/zendesk\.com$/);
  }
  await page.mouse.move(0, 0);
  await page.screenshot({ path: `${screenshotDir}world-ontology-atlas-desktop.png` });
  await page.screenshot({
    path: `${screenshotDir}world-ontology-atlas-desktop-full.png`,
    fullPage: true,
  });
});

test("searches the catalog, opens object details with the keyboard, and preserves them across languages", async ({
  page,
}) => {
  await search(page).fill("Socotra");
  const service = page.getByRole("button", { name: "Socotra", exact: true });
  await service.click();
  const fnol = canvas(page).getByRole("button", { name: "FNOL", exact: true });
  await fnol.focus();
  await fnol.press("Enter");
  await expect(fnol).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "オブジェクトの詳細" })).toContainText("FNOL");
  await expect(fnol.locator("[data-focus-ring]")).toBeVisible();

  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(
    page.getByRole("searchbox", { name: "Search ontologies, services and objects" }),
  ).toHaveValue("Socotra");
  const englishCanvas = page.getByRole("group", {
    name: "Objects and relations of existing services",
  });
  await expect(englishCanvas.getByRole("button", { name: "FNOL", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("list", { name: "Official sources" })).toBeVisible();

  await page.getByRole("button", { name: "日本語", exact: true }).click();
  await search(page).fill("見つからないモデルを探す");
  await expect(page.getByText("該当するモデルがありません。", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "検索をクリア", exact: true }).click();
  await expect(search(page)).toHaveValue("");
  await expect(canvas(page)).toBeVisible();
});

test("loads the product or provider logo for all twenty-two models and follows its source", async ({
  page,
}) => {
  let checked = 0;
  for (const topic of MODEL_ATLAS) {
    await page
      .getByRole("complementary")
      .getByRole("button", { name: topic.title.ja, exact: true })
      .click();
    const comparisons = page.getByRole("group", { name: "サービスを比較", exact: true });
    await expect(comparisons.locator("img[data-service-logo]")).toHaveCount(topic.models.length);
    for (const model of topic.models) {
      const source = logoSources.find((entry) => entry.services.includes(model.service));
      expect(source, `${model.service} must have a documented logo source`).toBeDefined();
      const card = comparisons.getByRole("button", { name: model.service, exact: true });
      const image = card.locator("img[data-service-logo]");
      await expect(image).toHaveAttribute("data-service-logo", model.service);
      await expect(image).toHaveAttribute("src", `/model-atlas-logos/${source!.file}`);
      await expect
        .poll(() =>
          image.evaluate(
            (element) =>
              element instanceof HTMLImageElement && element.complete && element.naturalWidth > 0,
          ),
        )
        .toBe(true);
      await card.click();
      await expect(card).toHaveAttribute("aria-pressed", "true");
      await expect(comparisons.locator('[aria-pressed="true"]')).toHaveCount(1);
      await expect(page.getByRole("link", { name: "ロゴの出典", exact: true })).toHaveAttribute(
        "href",
        source!.sourcePage,
      );
      checked++;
    }
    await page.getByRole("heading", { name: "World Ontology", exact: true }).click();
    await page.mouse.move(0, 0);
    await comparisons.screenshot({
      path: `${screenshotDir}world-ontology-atlas-logos-${topic.id}.png`,
    });
  }
  expect(checked).toBe(22);
});

test("finds the seven added services with sources and separates product concepts from API models", async ({
  page,
}) => {
  const examples = [
    { service: "Sierra", node: "Live Assist", product: true },
    { service: "Decagon", node: "Decagon Assist", product: true },
    { service: "Cresta", node: "Agentic Assist", product: true },
    { service: "Liberate", node: "Nicole", product: true },
    { service: "Vapi", node: "Assistant", product: false },
    { service: "Retell AI", node: "Voice Agent", product: false },
    { service: "Bland AI", node: "Agent Version", product: false },
  ];
  for (const example of examples) {
    await search(page).fill(example.service);
    await expect(page.getByText("1 件の収録モデル", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: example.service, exact: true }).click();
    const node = canvas(page).getByRole("button", { name: example.node, exact: true });
    await expect(node).toBeVisible();
    await node.focus();
    await node.press("Enter");
    await expect(node).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("公開製品モデル", { exact: true })).toHaveCount(
      example.product ? 1 : 0,
    );
    const note = page.getByText(
      "公式製品資料にある概念を整理しています。API 名やフィールドの型は未確認です。",
      { exact: true },
    );
    if (example.product) await expect(note).toBeVisible();
    else await expect(note).toHaveCount(0);
    const model = MODEL_ATLAS.flatMap((topic) => topic.models).find(
      (entry) => entry.service === example.service,
    )!;
    const sources = page.getByRole("list", { name: "公式出典" }).getByRole("link");
    await expect(sources).toHaveCount(model.sources.length);
    expect(
      await sources.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
    ).toEqual(model.sources.map((source) => source.url));
    await page.getByRole("heading", { name: "World Ontology", exact: true }).click();
    await page.mouse.move(0, 0);
    await page.screenshot({
      path: `${screenshotDir}${example.service.toLowerCase().replaceAll(" ", "-")}.png`,
      fullPage: true,
    });
  }
  await search(page).fill("YC");
  await expect(page.getByText("3 件の収録モデル", { exact: true })).toBeVisible();
  const comparisons = page.getByRole("group", { name: "サービスを比較", exact: true });
  await expect(comparisons.getByRole("button")).toHaveCount(3);
  for (const service of ["Vapi", "Retell AI", "Bland AI"]) {
    await comparisons.getByRole("button", { name: service, exact: true }).click();
    await expect(
      page.getByRole("list", { name: "公式出典" }).getByRole("link", { name: /Y Combinator/ }),
    ).toHaveAttribute("href", /ycombinator\.com\/companies\//);
  }
});

test("reveals an object selected from the sidebar after zooming it outside the canvas", async ({
  page,
}) => {
  for (let step = 0; step < 4; step++) {
    await page.getByRole("button", { name: "拡大", exact: true }).click();
  }
  const frame = await bounds(canvas(page));
  const target = canvas(page).getByRole("button", { name: "AgentInfo", exact: true });
  expect(inside(await bounds(target), frame)).toBe(false);
  await page
    .getByRole("complementary")
    .getByRole("button", { name: "AgentInfo", exact: true })
    .click();
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => inside(await bounds(target), frame)).toBe(true);
  await expect(page.getByRole("region", { name: "オブジェクトの詳細" })).toContainText(
    "この抜粋では操作を収録していません。",
  );
});

test("keeps the diagram and source links usable at a narrow width with reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(canvas(page)).toBeVisible();
  expect((await bounds(canvas(page))).height).toBeGreaterThan(200);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page
    .getByRole("complementary")
    .getByRole("button", { name: "Callwell の競合：AI 応対と有人支援", exact: true })
    .click();
  await page.getByRole("button", { name: "Cresta", exact: true }).click();
  await page.getByRole("button", { name: "全体を表示", exact: true }).click();
  await expect(
    canvas(page).getByRole("button", { name: "Agentic Assist", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("公開製品モデル", { exact: true })).toBeVisible();
  await expect(page.getByRole("list", { name: "公式出典" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("heading", { name: "World Ontology", exact: true }).click();
  await page.mouse.move(0, 0);
  await page.screenshot({
    path: `${screenshotDir}competitors-mobile.png`,
    fullPage: true,
  });
});
