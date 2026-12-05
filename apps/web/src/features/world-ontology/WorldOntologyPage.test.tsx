import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { MODEL_ATLAS } from "@kfc/shared/model-atlas";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderApp, serveApi } from "../../test-utils.tsx";

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("locale", "ja");
  serveApi();
});
afterEach(cleanup);

const diagram = () => screen.getByRole("group", { name: "先行サービスのオブジェクトと関係" });
const sidebar = () => screen.getByRole("complementary");
const search = () =>
  screen.getByRole("searchbox", { name: "オントロジー・サービス・オブジェクトを検索" });
const open = async () => {
  renderApp("/world-ontology");
  await screen.findByRole("heading", { name: "World Ontology" });
};

describe("world ontology screen", () => {
  test("opens the atlas from the sidebar with the first model and its official sources", async () => {
    await open();
    const nav = screen.getByRole("navigation", { name: "メイン" });
    const link = within(nav).getByRole("link", { name: "World Ontology" });
    expect(link.getAttribute("href")).toBe("/world-ontology");
    expect(link.hasAttribute("data-active")).toBe(true);
    expect(screen.getByRole("heading", { name: "Model atlas" })).toBeDefined();
    expect(screen.getByText("7 テーマ / 22 モデル")).toBeDefined();
    for (const topic of MODEL_ATLAS) {
      expect(within(sidebar()).getByRole("button", { name: topic.title.ja })).toBeDefined();
    }
    const first = MODEL_ATLAS[0]!.models[0]!;
    expect(within(diagram()).getAllByRole("button")).toHaveLength(first.objects.length);
    expect(diagram().querySelectorAll("[data-relation]")).toHaveLength(first.relations.length);
    const sources = screen.getByRole("list", { name: "公式出典" });
    for (const source of first.sources) {
      expect(within(sources).getByRole("link", { name: source.title }).getAttribute("href")).toBe(
        source.url,
      );
    }
  });

  test("switches between the seven comparisons and keeps each graph attached to its sources", async () => {
    await open();
    for (const topic of MODEL_ATLAS) {
      fireEvent.click(within(sidebar()).getByRole("button", { name: topic.title.ja }));
      for (const model of topic.models) {
        fireEvent.click(screen.getByRole("button", { name: model.service }));
        expect(within(diagram()).getAllByRole("button")).toHaveLength(model.objects.length);
        for (const object of model.objects) {
          expect(within(diagram()).getByRole("button", { name: object.name })).toBeDefined();
        }
        expect(diagram().querySelectorAll("[data-relation]")).toHaveLength(model.relations.length);
        const sources = screen.getByRole("list", { name: "公式出典" });
        expect(
          within(sources)
            .getAllByRole("link")
            .map((source) => source.getAttribute("href")),
        ).toEqual(model.sources.map((source) => source.url));
        expect(document.querySelector("time")?.getAttribute("datetime")).toBe(model.verifiedAt);
      }
    }
  });

  test("finds an insurance model from another topic and recovers from an empty search", async () => {
    await open();
    fireEvent.change(search(), { target: { value: "Socotra" } });
    fireEvent.click(screen.getByRole("button", { name: "Socotra" }));
    expect(within(diagram()).getByRole("button", { name: "FNOL" })).toBeDefined();

    fireEvent.change(search(), { target: { value: "モデルが存在しない検索語" } });
    expect(screen.getByText("該当するモデルがありません。")).toBeDefined();
    expect(screen.queryByRole("group", { name: "先行サービスのオブジェクトと関係" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "検索をクリア" }));
    expect((search() as HTMLInputElement).value).toBe("");
    expect(within(diagram()).getAllByRole("button").length).toBeGreaterThan(0);
  });

  test("searches each service without including its competitors from the topic summary", async () => {
    await open();
    fireEvent.change(search(), { target: { value: "Zendesk" } });
    expect(screen.getByText("2 件の収録モデル")).toBeDefined();
    const comparisons = () => screen.getByRole("group", { name: "サービスを比較" });
    expect(within(comparisons()).getAllByRole("button")).toHaveLength(1);
    expect(within(comparisons()).getByRole("button", { name: "Zendesk" })).toBeDefined();
    expect(within(diagram()).getByRole("button", { name: "Call" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Amazon Connect Customer" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Salesforce Voice" })).toBeNull();

    fireEvent.click(within(sidebar()).getByRole("button", { name: "根拠つきの答え" }));
    expect(within(comparisons()).getAllByRole("button")).toHaveLength(1);
    expect(within(comparisons()).getByRole("button", { name: "Zendesk" })).toBeDefined();
    expect(within(diagram()).getByRole("button", { name: "Article" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Amazon Connect" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Intercom" })).toBeNull();
  });

  test("finds all seven added services and distinguishes product concepts from confirmed APIs", async () => {
    await open();
    const examples = [
      { service: "Sierra", node: "Live Assist", basis: "product" },
      { service: "Decagon", node: "Decagon Assist", basis: "product" },
      { service: "Cresta", node: "Agentic Assist", basis: "product" },
      { service: "Liberate", node: "Nicole", basis: "product" },
      { service: "Vapi", node: "Assistant", basis: "api" },
      { service: "Retell AI", node: "Voice Agent", basis: "api" },
      { service: "Bland AI", node: "Agent Version", basis: "api" },
    ];
    const note = "公式製品資料にある概念を整理しています。API 名やフィールドの型は未確認です。";
    for (const example of examples) {
      fireEvent.change(search(), { target: { value: example.service } });
      expect(screen.getByText("1 件の収録モデル")).toBeDefined();
      fireEvent.click(screen.getByRole("button", { name: example.service }));
      const model = MODEL_ATLAS.flatMap((topic) => topic.models).find(
        (entry) => entry.service === example.service,
      )!;
      const node = within(diagram()).getByRole("button", { name: example.node });
      fireEvent.keyDown(node, { key: "Enter" });
      const object = model.objects.find((entry) => entry.name === example.node)!;
      const details = screen.getByRole("region", { name: "オブジェクトの詳細" });
      expect(details.textContent).toContain(object.apiName);
      expect(details.textContent).toContain(object.kind);
      const sources = screen.getByRole("list", { name: "公式出典" });
      expect(
        within(sources)
          .getAllByRole("link")
          .map((link) => link.getAttribute("href")),
      ).toEqual(model.sources.map((source) => source.url));
      if (example.basis === "product") {
        expect(screen.getByText("公開製品モデル")).toBeDefined();
        expect(screen.getByText(note)).toBeDefined();
        expect(object.kind).toBe("Public product concept");
        expect(object.apiName.toLowerCase()).toMatch(/not (publicly confirmed|verified)/);
      } else {
        expect(screen.queryByText("公開製品モデル")).toBeNull();
        expect(screen.queryByText(note)).toBeNull();
        expect(details.textContent).toContain("REST API object");
      }
    }
  });

  test("finds the three YC voice platforms with their documented batches and directory sources", async () => {
    await open();
    fireEvent.change(search(), { target: { value: "YC" } });
    expect(screen.getByText("3 件の収録モデル")).toBeDefined();
    fireEvent.change(search(), { target: { value: "yc" } });
    expect(screen.getByText("3 件の収録モデル")).toBeDefined();
    const comparisons = screen.getByRole("group", { name: "サービスを比較" });
    expect(within(comparisons).getAllByRole("button")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: "Liberate" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Guidewire ClaimCenter" })).toBeNull();
    for (const example of [
      { service: "Vapi", batch: "YC W21", slug: "vapi" },
      { service: "Retell AI", batch: "YC W24", slug: "retell-ai" },
      { service: "Bland AI", batch: "YC S23", slug: "bland-ai" },
    ]) {
      fireEvent.click(within(comparisons).getByRole("button", { name: example.service }));
      expect(screen.getByText((text) => text.startsWith(example.batch))).toBeDefined();
      const sources = screen.getByRole("list", { name: "公式出典" });
      expect(
        within(sources)
          .getByRole("link", { name: /Y Combinator/ })
          .getAttribute("href"),
      ).toBe(`https://www.ycombinator.com/companies/${example.slug}`);
    }
  });

  test("keeps the product model limitation visible when the language changes", async () => {
    await open();
    fireEvent.change(search(), { target: { value: "Sierra" } });
    fireEvent.click(screen.getByRole("button", { name: "EN" }));
    expect(screen.getByText("Public product model")).toBeDefined();
    expect(
      screen.getByText(
        "Concepts from official product documentation. API names and field types have not been verified.",
      ),
    ).toBeDefined();
    expect(
      (
        screen.getByRole("searchbox", {
          name: "Search ontologies, services and objects",
        }) as HTMLInputElement
      ).value,
    ).toBe("Sierra");
  });

  test("does not carry a selected object into a different model with the same local object ID", async () => {
    await open();
    const selected = within(diagram()).getByRole("button", { name: "AgentInfo" });
    fireEvent.keyDown(selected, { key: "Enter" });
    expect(selected.getAttribute("aria-pressed")).toBe("true");
    const details = () => screen.getByRole("region", { name: "オブジェクトの詳細" });
    expect(within(details()).getByText("表示名")).toBeDefined();
    expect(within(details()).getByText("この抜粋では操作を収録していません。")).toBeDefined();

    // Both models use the local ID "agent", but their objects describe different records.
    fireEvent.change(search(), { target: { value: "AfterContactWork" } });
    expect(within(diagram()).getByRole("button", { name: "ContactRecord" })).toBeDefined();
    expect(
      within(diagram()).getByRole("button", { name: "Agent" }).getAttribute("aria-pressed"),
    ).toBe("false");
    expect(
      within(details()).getByText(
        "図か左の一覧からオブジェクトを選ぶと、表示名・API 名・型・操作を確認できます。",
      ),
    ).toBeDefined();
  });

  test("selects an object with the keyboard and shows API metadata and supported operations", async () => {
    await open();
    const model = MODEL_ATLAS[0]!.models.find((entry) => entry.service === "Zendesk")!;
    fireEvent.click(screen.getByRole("button", { name: model.service }));
    const object = model.objects.find((entry) => entry.operations.length > 0)!;
    const node = within(diagram()).getByRole("button", { name: object.name });
    fireEvent.keyDown(node, { key: "Enter" });
    expect(node.getAttribute("aria-pressed")).toBe("true");
    const details = screen.getByRole("region", { name: "オブジェクトの詳細" });
    expect(details.textContent).toContain(object.apiName);
    expect(details.textContent).toContain(object.uiName.ja);
    expect(details.textContent).toContain(object.kind);
    for (const operation of object.operations) expect(details.textContent).toContain(operation);
    fireEvent.keyDown(node, { key: " " });
    expect(node.getAttribute("aria-pressed")).toBe("false");
  });

  test("changes detail and relation labels and zooms the diagram", async () => {
    await open();
    const model = MODEL_ATLAS[0]!.models[0]!;
    const object = model.objects[0]!;
    const levels = within(screen.getByRole("group", { name: "詳細度" }));
    const node = () => within(diagram()).getByRole("button", { name: object.name });
    expect(node().textContent).toContain(object.attributes[0]!);
    fireEvent.click(levels.getByRole("button", { name: "簡易" }));
    expect(node().textContent).toBe(object.name);
    fireEvent.click(levels.getByRole("button", { name: "全項目" }));
    expect(node().textContent).toContain(object.attributes[0]!);
    fireEvent.click(screen.getByText("つながりの名前を表示"));
    for (const relation of model.relations) {
      expect(within(diagram()).getAllByText(relation.label.ja).length).toBeGreaterThan(0);
    }
    fireEvent.click(screen.getByRole("button", { name: "拡大" }));
    expect(screen.getByText("120%")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "縮小" }));
    expect(screen.getByText("100%")).toBeDefined();
  });

  test("keeps the query and selected model when the language changes", async () => {
    await open();
    fireEvent.change(search(), { target: { value: "Socotra" } });
    fireEvent.click(screen.getByRole("button", { name: "Socotra" }));
    fireEvent.keyDown(within(diagram()).getByRole("button", { name: "FNOL" }), {
      key: "Enter",
    });
    fireEvent.click(screen.getByRole("button", { name: "EN" }));
    expect(
      (
        screen.getByRole("searchbox", {
          name: "Search ontologies, services and objects",
        }) as HTMLInputElement
      ).value,
    ).toBe("Socotra");
    const englishDiagram = screen.getByRole("group", {
      name: "Objects and relations of existing services",
    });
    expect(
      within(englishDiagram).getByRole("button", { name: "FNOL" }).getAttribute("aria-pressed"),
    ).toBe("true");
    expect(screen.getByRole("list", { name: "Official sources" })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "日本語" }));
    expect((search() as HTMLInputElement).value).toBe("Socotra");
    expect(
      within(diagram()).getByRole("button", { name: "FNOL" }).getAttribute("aria-pressed"),
    ).toBe("true");
  });

  test("opens the model named in the URL", async () => {
    renderApp("/world-ontology?model=twilio-task-transfers");
    await screen.findByRole("heading", { name: "World Ontology" });
    const model = MODEL_ATLAS.flatMap((t) => t.models).find(
      (m) => m.id === "twilio-task-transfers",
    )!;
    for (const object of model.objects) {
      expect(within(diagram()).getByRole("button", { name: object.name })).toBeDefined();
    }
  });
});
