import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderApp, serveApi } from "../../test-utils.tsx";

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("locale", "ja");
  serveApi();
});
afterEach(cleanup);

const open = async () => {
  renderApp("/space-ontology");
  await screen.findByRole("heading", { name: "Space ontology" });
  const sidebar = screen.getByRole("complementary");
  const diagram = screen.getByRole("group", { name: "オブジェクトとつながりの図" });
  return { sidebar, diagram };
};
const node = (diagram: HTMLElement, name: string) => within(diagram).getByRole("button", { name });
const relations = (diagram: HTMLElement) =>
  [...diagram.querySelectorAll("[data-relation]")].map((e) => e.getAttribute("data-relation"));

describe("space ontology screen", () => {
  test("opens from the sidebar and draws every object and relation", async () => {
    const { sidebar, diagram } = await open();
    const nav = screen.getByRole("navigation", { name: "メイン" });
    expect(within(nav).getByRole("link", { name: "Space ontology" }).getAttribute("href")).toBe(
      "/space-ontology",
    );
    expect(within(sidebar).getByText("20 / 20")).toBeDefined();
    expect(within(diagram).getAllByRole("button")).toHaveLength(20);
    expect(relations(diagram)).toHaveLength(23);
  });

  test("unchecking an object removes it and its relations from the diagram", async () => {
    const { sidebar, diagram } = await open();
    fireEvent.click(within(sidebar).getByRole("checkbox", { name: "オブジェクトA" }));
    expect(within(sidebar).getByText("19 / 20")).toBeDefined();
    expect(within(diagram).queryByRole("button", { name: "オブジェクトA" })).toBeNull();
    expect(relations(diagram).some((r) => r?.startsWith("a->") || r?.endsWith("->a"))).toBe(false);
  });

  test("none, then one, then its related objects", async () => {
    const { sidebar, diagram } = await open();
    fireEvent.click(within(sidebar).getByRole("button", { name: "なし" }));
    expect(within(diagram).queryAllByRole("button")).toHaveLength(0);
    fireEvent.click(within(sidebar).getByRole("checkbox", { name: "オブジェクトA" }));
    fireEvent.click(within(sidebar).getByRole("button", { name: "＋つながり" }));
    expect(within(sidebar).getByText("5 / 20")).toBeDefined();
    fireEvent.click(within(sidebar).getByRole("button", { name: "すべて" }));
    expect(within(sidebar).getByText("20 / 20")).toBeDefined();
  });

  test("clicking an object selects it and puts the unrelated ones out of focus", async () => {
    const { diagram } = await open();
    const g = node(diagram, "オブジェクトG");
    fireEvent.pointerDown(g, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerUp(diagram, { clientX: 10, clientY: 10, pointerId: 1 });
    expect(g.getAttribute("aria-pressed")).toBe("true");
    expect(node(diagram, "オブジェクトI").getAttribute("class")).not.toContain("opacity-25");
    expect(node(diagram, "オブジェクトT").getAttribute("class")).toContain("opacity-25");
    // Clicking the background clears the selection.
    fireEvent.pointerDown(diagram, { clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.pointerUp(diagram, { clientX: 0, clientY: 0, pointerId: 1 });
    expect(g.getAttribute("aria-pressed")).toBe("false");
  });

  test("dragging an object moves it without selecting it", async () => {
    const { diagram } = await open();
    const a = node(diagram, "オブジェクトA");
    const before = a.getAttribute("transform");
    fireEvent.pointerDown(a, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(diagram, { clientX: 60, clientY: 30, pointerId: 1 });
    fireEvent.pointerUp(diagram, { clientX: 60, clientY: 30, pointerId: 1 });
    expect(a.getAttribute("transform")).not.toBe(before);
    expect(a.getAttribute("aria-pressed")).toBe("false");
  });

  test("dragging the background pans the whole diagram", async () => {
    const { diagram } = await open();
    const content = diagram.querySelector("g")!;
    const before = content.getAttribute("transform");
    fireEvent.pointerDown(diagram, { clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(diagram, { clientX: 40, clientY: 40, pointerId: 1 });
    fireEvent.pointerUp(diagram, { clientX: 40, clientY: 40, pointerId: 1 });
    expect(content.getAttribute("transform")).not.toBe(before);
  });

  test("search steps through the matching objects", async () => {
    const { diagram } = await open();
    fireEvent.change(screen.getByRole("searchbox", { name: "オブジェクト・項目・値を検索" }), {
      target: { value: "項目4" },
    });
    expect(screen.getByTestId("match-count").textContent).toBe("0 / 5");
    fireEvent.click(screen.getByRole("button", { name: "次へ" }));
    expect(screen.getByTestId("match-count").textContent).toBe("1 / 5");
    expect(node(diagram, "オブジェクトA").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "前へ" }));
    expect(screen.getByTestId("match-count").textContent).toBe("5 / 5");
    expect(node(diagram, "オブジェクトS").getAttribute("aria-pressed")).toBe("true");
  });

  test("the match count follows the selection when the diagram or the selection changes", async () => {
    const { sidebar, diagram } = await open();
    fireEvent.change(screen.getByRole("searchbox", { name: "オブジェクト・項目・値を検索" }), {
      target: { value: "項目4" },
    });
    fireEvent.click(screen.getByRole("button", { name: "前へ" }));
    expect(screen.getByTestId("match-count").textContent).toBe("5 / 5");

    // Hiding objects, the selected one among them, leaves no stale position like "5 / 2".
    for (const name of ["オブジェクトA", "オブジェクトC", "オブジェクトS"])
      fireEvent.click(within(sidebar).getByRole("checkbox", { name }));
    expect(screen.getByTestId("match-count").textContent).toBe("0 / 2");

    // Clicking a match on the diagram makes it the current one, and Next goes on from there.
    fireEvent.pointerDown(node(diagram, "オブジェクトL"), { clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.pointerUp(diagram, { clientX: 0, clientY: 0, pointerId: 1 });
    expect(screen.getByTestId("match-count").textContent).toBe("2 / 2");
    fireEvent.click(screen.getByRole("button", { name: "次へ" }));
    expect(screen.getByTestId("match-count").textContent).toBe("1 / 2");
    expect(node(diagram, "オブジェクトG").getAttribute("aria-pressed")).toBe("true");
  });

  test("a role puts the objects of the other roles out of focus", async () => {
    const { diagram } = await open();
    fireEvent.click(
      within(screen.getByRole("group", { name: "立場" })).getByRole("button", { name: "運営者" }),
    );
    expect(node(diagram, "オブジェクトC").getAttribute("class")).not.toContain("opacity-25");
    expect(node(diagram, "オブジェクトA").getAttribute("class")).toContain("opacity-25");
    expect(node(diagram, "オブジェクトD").getAttribute("class")).toContain("opacity-25");
  });

  test("the detail level shows the name, the key fields, or every field", async () => {
    const { diagram } = await open();
    const c = node(diagram, "オブジェクトC");
    const levels = within(screen.getByRole("group", { name: "詳細度" }));
    expect(c.textContent).toContain("項目2");
    expect(c.textContent).not.toContain("項目5");
    fireEvent.click(levels.getByRole("button", { name: "全項目" }));
    expect(node(diagram, "オブジェクトC").textContent).toContain("項目5");
    fireEvent.click(levels.getByRole("button", { name: "簡易" }));
    expect(node(diagram, "オブジェクトC").textContent).toBe("オブジェクトC");
  });

  test("relation names show on hover, or always when asked", async () => {
    const { diagram } = await open();
    expect(within(diagram).queryByText("関係1")).toBeNull();
    fireEvent.pointerEnter(diagram.querySelector('[data-relation="a->b"]')!);
    expect(within(diagram).getByText("関係1")).toBeDefined();
    fireEvent.click(screen.getByText("つながりの名前を全部出す"));
    expect(within(diagram).getByText("関係23")).toBeDefined();
  });

  test("the zoom buttons change the zoom", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "拡大" }));
    expect(screen.getByText("120%")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "縮小" }));
    fireEvent.click(screen.getByRole("button", { name: "縮小" }));
    expect(screen.getByText("83%")).toBeDefined();
  });
});
