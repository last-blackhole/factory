import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { cleanup, screen, within } from "@testing-library/react";
import { renderApp, serveApi } from "../../test-utils.tsx";

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("locale", "ja");
  serveApi();
});
afterEach(cleanup);

describe("world ontology screen", () => {
  test("opens from the sidebar", async () => {
    renderApp("/world-ontology");
    await screen.findByRole("heading", { name: "World ontology" });
    const nav = screen.getByRole("navigation", { name: "メイン" });
    const link = within(nav).getByRole("link", { name: "World ontology" });
    expect(link.getAttribute("href")).toBe("/world-ontology");
    expect(link.hasAttribute("data-active")).toBe(true);
    expect(screen.getByText("まだオブジェクトがありません。")).toBeDefined();
  });
});
