import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderApp, serveApi } from "./test-utils.tsx";

// happy-dom's own handle on the window (test-setup.ts). The DOM types do not know it.
type Viewport = { width: number; height: number };
const { happyDOM } = window as unknown as { happyDOM: { setViewport(to: Viewport): void } };
const setWidth = (width: number) => happyDOM.setViewport({ width, height: 800 });

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("locale", "ja");
  serveApi();
});
afterEach(() => {
  cleanup();
  setWidth(1024);
});

describe("the frame around the screens", () => {
  test("the bar's button folds the sidebar to its icons and opens it again", async () => {
    renderApp("/ledger");
    const nav = await screen.findByRole("navigation", { name: "メイン" });
    const state = () => nav.closest("[data-state]")?.getAttribute("data-state");
    // The sidebar's edge toggles it too: the bar's button is the one with the text.
    const toggle = screen.getByText("Toggle Sidebar");
    expect(state()).toBe("expanded");

    fireEvent.click(toggle);
    expect(state()).toBe("collapsed");
    // Folded, the screens keep their names.
    expect(within(nav).getByRole("link", { name: "シグナル" })).toBeDefined();

    fireEvent.click(toggle);
    expect(state()).toBe("expanded");
  });

  test("on a narrow screen the navigation opens from the bar's button", async () => {
    setWidth(375);
    renderApp("/ledger");
    await screen.findByRole("heading", { name: "決定と根拠" });
    expect(screen.queryByRole("navigation", { name: "メイン" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Toggle Sidebar" }));

    const nav = await screen.findByRole("navigation", { name: "メイン" });
    await waitFor(() => expect(within(nav).getAllByRole("link")).toHaveLength(4));
  });

  test("the ledger opens from More at the sidebar's foot", async () => {
    renderApp("/signals");
    const nav = await screen.findByRole("navigation", { name: "メイン" });
    expect(within(nav).queryByRole("link", { name: "記録" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "その他" }));

    const ledger = await screen.findByRole("menuitem", { name: "記録" });
    expect(ledger.getAttribute("href")).toBe("/ledger");
  });

  test("the sidebar shows that CallWell is connected", async () => {
    renderApp("/signals");
    const callwell = await screen.findByRole("img", { name: "CallWell" });
    expect(callwell.parentElement?.textContent).toContain("接続中");
  });

  test("MCP at the sidebar's foot opens the Developer Docs in the reader's language", async () => {
    renderApp("/signals");
    const mcp = await screen.findByRole("link", { name: "MCP(Developer Docs を開く)" });
    expect(mcp.getAttribute("href")).toBe("https://c0mpiled-kfc-dev-docs.taikid16.workers.dev/mcp");
    expect(mcp.getAttribute("target")).toBe("_blank");

    fireEvent.click(screen.getByRole("button", { name: "EN" }));

    const english = await screen.findByRole("link", { name: "MCP (opens the Developer Docs)" });
    expect(english.getAttribute("href")).toBe(
      "https://c0mpiled-kfc-dev-docs.taikid16.workers.dev/en/mcp",
    );
  });
});
