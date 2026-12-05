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
  renderApp("/org-ontology");
  await screen.findByRole("heading", { name: "Org Ontology" });
  const sidebar = screen.getByRole("complementary");
  const diagram = screen.getByRole("group", { name: "オブジェクトとつながりの図" });
  return { sidebar, diagram };
};
const node = (diagram: HTMLElement, name: string) => within(diagram).getByRole("button", { name });
const relations = (diagram: HTMLElement) =>
  [...diagram.querySelectorAll("[data-relation]")].map((e) => e.getAttribute("data-relation"));

describe("org ontology screen", () => {
  test("opens from the sidebar and draws every object and relation", async () => {
    const { sidebar, diagram } = await open();
    const nav = screen.getByRole("navigation", { name: "メイン" });
    expect(within(nav).getByRole("link", { name: "Org Ontology" }).getAttribute("href")).toBe(
      "/org-ontology",
    );
    expect(within(sidebar).getByText("21 / 21")).toBeDefined();
    expect(within(diagram).getAllByRole("button")).toHaveLength(21);
    expect(relations(diagram)).toHaveLength(29);
  });

  test("unchecking an object removes it and its relations from the diagram", async () => {
    const { sidebar, diagram } = await open();
    fireEvent.click(within(sidebar).getByRole("checkbox", { name: "通話" }));
    expect(within(sidebar).getByText("20 / 21")).toBeDefined();
    expect(within(diagram).queryByRole("button", { name: "通話" })).toBeNull();
    expect(relations(diagram).some((r) => r?.startsWith("calls->") || r?.endsWith("->calls"))).toBe(
      false,
    );
  });

  test("none, then one, then its related objects", async () => {
    const { sidebar, diagram } = await open();
    fireEvent.click(within(sidebar).getByRole("button", { name: "なし" }));
    expect(within(diagram).queryAllByRole("button")).toHaveLength(0);
    fireEvent.click(within(sidebar).getByRole("checkbox", { name: "契約" }));
    fireEvent.click(within(sidebar).getByRole("button", { name: "＋つながり" }));
    expect(within(sidebar).getByText("4 / 21")).toBeDefined();
    fireEvent.click(within(sidebar).getByRole("button", { name: "すべて" }));
    expect(within(sidebar).getByText("21 / 21")).toBeDefined();
  });

  test("clicking an object selects it and puts the unrelated ones out of focus", async () => {
    const { diagram } = await open();
    const g = node(diagram, "転送");
    fireEvent.pointerDown(g, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerUp(diagram, { clientX: 10, clientY: 10, pointerId: 1 });
    expect(g.getAttribute("aria-pressed")).toBe("true");
    expect(node(diagram, "窓口").getAttribute("class")).not.toContain("opacity-25");
    expect(node(diagram, "スキル").getAttribute("class")).toContain("opacity-25");
    // Clicking the background clears the selection.
    fireEvent.pointerDown(diagram, { clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.pointerUp(diagram, { clientX: 0, clientY: 0, pointerId: 1 });
    expect(g.getAttribute("aria-pressed")).toBe("false");
  });

  test("dragging an object moves it without selecting it", async () => {
    const { diagram } = await open();
    const a = node(diagram, "アカウント");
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
      target: { value: "account_id" },
    });
    expect(screen.getByTestId("match-count").textContent).toBe("0 / 7");
    fireEvent.click(screen.getByRole("button", { name: "次へ" }));
    expect(screen.getByTestId("match-count").textContent).toBe("1 / 7");
    expect(node(diagram, "メンバーシップ").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "前へ" }));
    expect(screen.getByTestId("match-count").textContent).toBe("7 / 7");
    expect(node(diagram, "監査ログ").getAttribute("aria-pressed")).toBe("true");
  });

  test("the match count follows the selection when the diagram or the selection changes", async () => {
    const { sidebar, diagram } = await open();
    fireEvent.change(screen.getByRole("searchbox", { name: "オブジェクト・項目・値を検索" }), {
      target: { value: "account_id" },
    });
    fireEvent.click(screen.getByRole("button", { name: "前へ" }));
    expect(screen.getByTestId("match-count").textContent).toBe("7 / 7");

    // Hiding objects, the selected one among them, leaves no stale position like "7 / 4".
    for (const name of ["メンバーシップ", "加入者", "監査ログ"])
      fireEvent.click(within(sidebar).getByRole("checkbox", { name }));
    expect(screen.getByTestId("match-count").textContent).toBe("0 / 4");

    // Clicking a match on the diagram makes it the current one, and Next goes on from there.
    fireEvent.pointerDown(node(diagram, "窓口"), { clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.pointerUp(diagram, { clientX: 0, clientY: 0, pointerId: 1 });
    expect(screen.getByTestId("match-count").textContent).toBe("3 / 4");
    fireEvent.click(screen.getByRole("button", { name: "次へ" }));
    expect(screen.getByTestId("match-count").textContent).toBe("4 / 4");
    expect(node(diagram, "知識記事").getAttribute("aria-pressed")).toBe("true");
  });

  test("a role puts the objects of the other roles out of focus", async () => {
    const { diagram } = await open();
    fireEvent.click(
      within(screen.getByRole("group", { name: "立場" })).getByRole("button", { name: "運営者" }),
    );
    expect(node(diagram, "役割").getAttribute("class")).not.toContain("opacity-25");
    expect(node(diagram, "通話").getAttribute("class")).toContain("opacity-25");
    expect(node(diagram, "発話").getAttribute("class")).toContain("opacity-25");
  });

  test("the detail level shows every field, or the name alone", async () => {
    const { diagram } = await open();
    const levels = within(screen.getByRole("group", { name: "詳細度" }));
    expect(node(diagram, "契約").textContent).toContain("end_date");
    fireEvent.click(levels.getByRole("button", { name: "簡易" }));
    expect(node(diagram, "契約").textContent).toBe("契約");
    fireEvent.click(levels.getByRole("button", { name: "全項目" }));
    expect(node(diagram, "契約").textContent).toContain("end_date");
  });

  test("relation names show on hover, or always when asked", async () => {
    const { diagram } = await open();
    expect(within(diagram).queryByText("about")).toBeNull();
    fireEvent.pointerEnter(diagram.querySelector('[data-relation="calls->claims"]')!);
    expect(within(diagram).getByText("about")).toBeDefined();
    fireEvent.click(screen.getByText("つながりの名前を全部出す"));
    expect(within(diagram).getByText("した人")).toBeDefined();
  });

  test("the zoom buttons change the zoom", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "拡大" }));
    expect(screen.getByText("120%")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "縮小" }));
    fireEvent.click(screen.getByRole("button", { name: "縮小" }));
    expect(screen.getByText("83%")).toBeDefined();
  });

  test("selects the object named in the URL", async () => {
    renderApp("/org-ontology?object=transfers");
    await screen.findByRole("heading", { name: "Org Ontology" });
    const diagram = screen.getByRole("group", { name: "オブジェクトとつながりの図" });
    expect(node(diagram, "転送").getAttribute("aria-pressed")).toBe("true");
  });
});
