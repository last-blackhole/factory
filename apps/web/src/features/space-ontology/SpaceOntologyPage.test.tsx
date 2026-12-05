import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { cleanup, screen, within } from "@testing-library/react";
import { renderApp, serveApi } from "../../test-utils.tsx";

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("locale", "ja");
  serveApi();
});
afterEach(cleanup);

describe("space ontology screen", () => {
  test("opens from the sidebar and says there is nothing yet", async () => {
    renderApp("/space-ontology");
    expect(await screen.findByRole("heading", { name: "Space ontology" })).toBeDefined();
    expect(screen.getByText("まだオブジェクトがありません。")).toBeDefined();
    const nav = screen.getByRole("navigation", { name: "メイン" });
    const entry = within(nav).getByRole("link", { name: "Space ontology" });
    expect(entry.getAttribute("href")).toBe("/space-ontology");
  });
});
