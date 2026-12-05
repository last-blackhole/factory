import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { insertRow } from "@kfc/api/test-support";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import {
  addCandidate,
  addInitiative,
  addSignal,
  link,
  renderApp,
  serveApi,
} from "../../test-utils.tsx";

let db: D1Database;

// "high" scores 96.0, "low" 24.0. "none" has no option, so it has no score. "done" is agreed.
async function seed() {
  await addInitiative(db, "high");
  await addCandidate(db, "high-1", "high");
  await addInitiative(db, "low");
  await addCandidate(db, "low-1", "low", { effort: 8 });
  await addInitiative(db, "none");
  await addInitiative(db, "done", { status: "agreed" });
  await addCandidate(db, "done-1", "done");
  await insertRow(db, "initiative_decisions", {
    number: 1,
    initiative_id: "done",
    candidate_id: "done-1",
    conclusion: "reuse",
    reason: "操作が減る",
    scheduled_on: "2026-12-19",
    judged_on: "2027-01-16",
    decided_by: "taiki",
    decided_at: Date.UTC(2026, 11, 2),
    prompt: "# [LB-1]",
  });
  await addSignal(db, "s1", { kind: "inquiry", fetched_at: Date.UTC(2026, 11, 1) });
  await addSignal(db, "s2", { kind: "deal", fetched_at: Date.UTC(2026, 10, 28) });
  await addSignal(db, "s3", { kind: "usage", fetched_at: Date.UTC(2026, 10, 20) });
  await link(db, "s1", "high");
  await link(db, "s2", "low");
}

const initiativeIds = (container: HTMLElement) =>
  [...container.querySelectorAll("[data-initiative-id]")].map((li) =>
    li.getAttribute("data-initiative-id"),
  );

beforeEach(async () => {
  localStorage.clear();
  localStorage.setItem("locale", "ja");
  db = serveApi();
  await seed();
});
afterEach(cleanup);

describe("signals screen", () => {
  test("opens at /signals and shows the voices and the initiatives in the API's order", async () => {
    const { container, router } = renderApp("/");

    expect(await screen.findByText("声 s1")).toBeDefined();
    expect(router.state.location.pathname).toBe("/signals");
    // Newest voice first, as the API returns them.
    expect(
      [...container.querySelectorAll("[data-signal-id]")].map((li) =>
        li.getAttribute("data-signal-id"),
      ),
    ).toEqual(["s1", "s2", "s3"]);

    await screen.findByText("施策 high");
    // Open initiatives by score, then the agreed ones; the one with no option has no score.
    expect(initiativeIds(container)).toEqual(["high", "low", "none", "done"]);
    const high = container.querySelector('[data-initiative-id="high"]') as HTMLElement;
    expect(within(high).getByText("96.0")).toBeDefined();
    const none = container.querySelector('[data-initiative-id="none"]') as HTMLElement;
    expect(within(none).getByText("–")).toBeDefined();
    expect(screen.getByText("合意済み")).toBeDefined();

    // Each voice names the initiative it is evidence for.
    const s1 = container.querySelector('[data-signal-id="s1"]') as HTMLElement;
    expect(s1.textContent).toContain("→ 施策 high");
    expect(s1.textContent).toContain("問い合わせ");
    expect(s1.textContent).toContain("2026/12/01");
    const s3 = container.querySelector('[data-signal-id="s3"]') as HTMLElement;
    expect(s3.textContent).toContain("関連する施策はまだありません");
  });

  test("switches the screen texts and the demo data to English, keeping scores and order", async () => {
    const { container } = renderApp("/signals");
    await screen.findByText("施策 high");

    fireEvent.click(screen.getByRole("button", { name: "EN" }));

    expect(await screen.findByText("EN 施策 high")).toBeDefined();
    expect(screen.getByText("EN 声 s1")).toBeDefined();
    expect(screen.getByRole("heading", { name: "Signals" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Decision room" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Reset demo data" })).toBeDefined();
    expect(initiativeIds(container)).toEqual(["high", "low", "none", "done"]);
    const high = container.querySelector('[data-initiative-id="high"]') as HTMLElement;
    expect(within(high).getByText("96.0")).toBeDefined();
    expect(screen.getByText("Agreed")).toBeDefined();
    expect(container.querySelector('[data-signal-id="s1"]')?.textContent).toContain("Dec 1, 2026");

    expect(document.documentElement.lang).toBe("en");
    expect(localStorage.getItem("locale")).toBe("en");

    fireEvent.click(screen.getByRole("button", { name: "日本語" }));
    expect(await screen.findByText("施策 high")).toBeDefined();
    expect(document.documentElement.lang).toBe("ja");
  });

  test("starts in the saved language, else in English", async () => {
    localStorage.setItem("locale", "en");
    renderApp("/signals");
    expect(await screen.findByText("EN 施策 high")).toBeDefined();
    cleanup();

    localStorage.clear();
    renderApp("/signals");
    expect(await screen.findByText("EN 施策 high")).toBeDefined();
  });

  test("choosing an initiative puts it in the URL and highlights its voices", async () => {
    const { container, router } = renderApp("/signals");
    fireEvent.click(await screen.findByRole("button", { name: "施策 high" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ initiative: "high" }));
    const active = (id: string) =>
      container.querySelector(`[data-signal-id="${id}"]`)?.getAttribute("data-active");
    expect([active("s1"), active("s2"), active("s3")]).toEqual(["true", "false", "false"]);

    fireEvent.click(screen.getByRole("button", { name: "施策 high" }));
    await waitFor(() => expect(router.state.location.search).toEqual({}));
    expect(active("s1")).toBe("false");
  });

  test("opens with an initiative already chosen from the URL", async () => {
    const { container } = renderApp("/signals?initiative=low");
    await screen.findByText("施策 low");
    await waitFor(() =>
      expect(container.querySelector('[data-signal-id="s2"]')?.getAttribute("data-active")).toBe(
        "true",
      ),
    );
    expect(screen.getByRole("button", { name: "施策 low" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  test("choosing a voice highlights the initiative it is evidence for", async () => {
    const { container } = renderApp("/signals");
    await screen.findByText("施策 high");
    fireEvent.click(screen.getByRole("button", { name: "声 s1" }));

    const linked = (id: string) =>
      container.querySelector(`[data-initiative-id="${id}"]`)?.getAttribute("data-linked");
    expect([linked("high"), linked("low")]).toEqual(["true", "false"]);

    // The voice opens its branches in a side pane. Closing the pane lets go of the voice.
    expect(screen.getByRole("dialog", { name: "分岐" })).toBeDefined();
    expect(screen.getByRole("region", { name: "Callwell オペレーター画面" })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(linked("high")).toBe("false"));
  });

  test("going back to a chosen initiative drops the voice chosen after it", async () => {
    const { container, router } = renderApp("/signals");
    fireEvent.click(await screen.findByRole("button", { name: "施策 high" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ initiative: "high" }));
    fireEvent.click(screen.getByRole("button", { name: "声 s2" }));
    await waitFor(() => expect(router.state.location.search).toEqual({}));

    router.history.back();
    await waitFor(() => expect(router.state.location.search).toEqual({ initiative: "high" }));

    // Only the initiative from the URL is chosen: the voice of the other initiative is not.
    expect(screen.getByRole("button", { name: "声 s2" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
    expect(container.querySelector('[data-initiative-id="low"]')?.getAttribute("data-linked")).toBe(
      "false",
    );
    expect(container.querySelector('[data-signal-id="s1"]')?.getAttribute("data-active")).toBe(
      "true",
    );
  });

  test("the demo advances a week at a time, feeding that week's voices in one by one", async () => {
    const { container } = renderApp("/signals");
    await screen.findByText("声 s1");
    const voices = () => container.querySelectorAll("[data-signal-id]").length;
    const ranking = () => container.querySelector("ol") as HTMLElement;
    // Outside the demo the made-up initiatives are not in the race.
    expect(within(ranking()).queryByText("シングルサインオン(SSO)")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "次の週へ(デモ)" }));
    expect(voices()).toBe(0);
    expect(screen.getByText("第39週")).toBeDefined();
    // Made-up initiatives join the race; they have no Decision room.
    const sso = within(ranking()).getByText("シングルサインオン(SSO)").closest("li") as HTMLElement;
    expect(within(sso).queryByRole("link")).toBeNull();

    await waitFor(() => expect(voices()).toBeGreaterThan(0));
    expect(screen.getByText("新着")).toBeDefined();
    // The week moves on as soon as the button is pressed.
    fireEvent.click(screen.getByRole("button", { name: "次の週へ(デモ)" }));
    expect(screen.getByText("第40週")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "デモを終える" }));
    expect(voices()).toBe(3);
    expect(within(ranking()).queryByText("シングルサインオン(SSO)")).toBeNull();
  });

  test("a kind filter shows only the voices of that kind", async () => {
    const { container } = renderApp("/signals");
    await screen.findByText("声 s1");
    const shown = () =>
      [...container.querySelectorAll("[data-signal-id]")].map((li) =>
        li.getAttribute("data-signal-id"),
      );
    expect(shown()).toEqual(["s1", "s2", "s3"]);
    expect(screen.getByText("3 件 · 3 種類")).toBeDefined();

    // Only the kinds that have a voice get a filter.
    const filters = screen.getByRole("group", { name: "種類で絞り込む" });
    expect(within(filters).queryByRole("button", { name: "競合" })).toBeNull();

    fireEvent.click(within(filters).getByRole("button", { name: "商談" }));
    expect(shown()).toEqual(["s2"]);
    fireEvent.click(within(filters).getByRole("button", { name: "すべて" }));
    expect(shown()).toEqual(["s1", "s2", "s3"]);
  });

  test("an initiative links to its Decision room", async () => {
    const { router } = renderApp("/signals");
    await screen.findByText("施策 high");
    const high = document.querySelector('[data-initiative-id="high"]') as HTMLElement;

    fireEvent.click(within(high).getByRole("link", { name: "Decision room で見る →" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/decision-room/high"));
    expect(await screen.findByRole("heading", { name: "施策 high" })).toBeDefined();
  });

  test("says so while nothing has arrived, and when loading fails", async () => {
    db = serveApi();
    renderApp("/signals");
    expect(await screen.findAllByText("まだありません。")).toHaveLength(2);
    cleanup();

    serveApi(() => new Response("boom", { status: 500 }));
    renderApp("/signals");
    expect(await screen.findAllByRole("alert")).toHaveLength(2);
  });
});

describe("app shell", () => {
  test("shows the four main screens in the navigation, and marks More while on the ledger", async () => {
    renderApp("/ledger");

    expect(await screen.findByRole("heading", { name: "決定と根拠" })).toBeDefined();
    const nav = screen.getByRole("navigation", { name: "メイン" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => a.getAttribute("aria-label")),
    ).toEqual(["シグナル", "Decision room", "Org Ontology", "World Ontology"]);
    expect(screen.getByRole("button", { name: "その他" }).hasAttribute("data-active")).toBe(true);
  });

  test("lists the initiatives at /decision-room", async () => {
    const { container } = renderApp("/decision-room");
    expect(await screen.findByRole("heading", { name: "Decision room" })).toBeDefined();
    await screen.findByText("施策 high");
    expect(initiativeIds(container)).toEqual(["high", "low", "none", "done"]);
    // Without a select handler the title is text, not a button.
    expect(screen.queryByRole("button", { name: "施策 high" })).toBeNull();
  });
});

describe("resetting the demo data", () => {
  const agreedIds = (container: HTMLElement) =>
    [...container.querySelectorAll('[aria-labelledby="agreed-heading"] [data-initiative-id]')].map(
      (li) => li.getAttribute("data-initiative-id"),
    );
  const openDialog = async () => {
    await screen.findByText("施策 done");
    fireEvent.click(screen.getByRole("button", { name: "デモデータをリセット" }));
    return screen.findByRole("alertdialog");
  };

  test("asks first, and does nothing when cancelled", async () => {
    const { container } = renderApp("/signals");
    const dialog = await openDialog();
    expect(
      within(dialog).getByText("すべての決定を削除して、最初の状態に戻します。"),
    ).toBeDefined();

    fireEvent.click(within(dialog).getByRole("button", { name: "キャンセル" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(agreedIds(container)).toEqual(["done"]);
  });

  test("deletes the decisions and puts the decided initiative back in review", async () => {
    const { container } = renderApp("/signals");
    const dialog = await openDialog();

    fireEvent.click(within(dialog).getByRole("button", { name: "リセット" }));

    expect((await screen.findByRole("status")).textContent).toBe("決定を 1 件削除しました。");
    // Nothing is agreed any more: the initiative is back in the ranking.
    await waitFor(() => expect(agreedIds(container)).toEqual([]));
    expect(container.querySelector('ol [data-initiative-id="done"]')).not.toBeNull();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.queryByText("合意済み")).toBeNull();
  });

  test("says so when the environment does not offer the reset", async () => {
    db = serveApi((path, init) =>
      path === "/api/demo/reset" && init?.method === "POST"
        ? new Response("not found", { status: 404 })
        : undefined,
    );
    await seed();
    renderApp("/signals");
    const dialog = await openDialog();

    fireEvent.click(within(dialog).getByRole("button", { name: "リセット" }));

    expect((await within(dialog).findByRole("alert")).textContent).toContain(
      "リセットできませんでした",
    );
    // The dialog stays open and the data is untouched.
    expect(screen.queryByRole("status")).toBeNull();
  });

  test("is in English when the screen is", async () => {
    localStorage.setItem("locale", "en");
    renderApp("/signals");
    await screen.findByText("EN 施策 done");
    fireEvent.click(screen.getByRole("button", { name: "Reset demo data" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Reset" }));
    expect((await screen.findByRole("status")).textContent).toBe("Deleted 1 decision.");
  });
});
