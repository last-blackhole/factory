import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { cleanup, screen, within } from "@testing-library/react";
import { renderApp, serveApi, serveWith } from "../../test-utils.tsx";

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("locale", "ja");
  serveApi();
});
afterEach(cleanup);

describe("ledger screen", () => {
  test("says so when nothing is decided yet", async () => {
    renderApp("/ledger");
    expect(await screen.findByText("まだ決定がありません。")).toBeDefined();
  });

  test("offers no way to add, edit or delete a record", async () => {
    renderApp("/ledger");
    await screen.findByText("まだ決定がありません。");
    expect(within(screen.getByRole("main")).queryAllByRole("button")).toEqual([]);
    expect(within(screen.getByRole("main")).queryAllByRole("textbox")).toEqual([]);
  });

  test("says so when the decisions cannot be loaded", async () => {
    serveWith(() => new Response("boom", { status: 500 }));
    renderApp("/ledger");
    expect((await screen.findByRole("alert")).textContent).toContain("読み込めませんでした");
  });
});
