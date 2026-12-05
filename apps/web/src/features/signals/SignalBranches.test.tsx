import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Signal } from "@/generated/api.ts";
import { SignalBranches } from "./SignalBranches.tsx";

const signal: Signal = {
  id: "s1",
  kind: "inquiry",
  quote: "3 回窓口を回された",
  source: { location: "Slack", position: "#support", fetchedAt: "2026-12-01T00:00:00Z" },
  initiativeIds: ["i1"],
} as Signal;
const kindLabel = {
  deal: "商談",
  interview: "インタビュー",
  inquiry: "問い合わせ",
  usage: "利用データ",
  competitor: "競合",
};

let closed = 0;
// The references link to other screens, so the pane needs a router around it.
const open = async () => {
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <SignalBranches
          signal={signal}
          kindLabel={kindLabel}
          linkedTitles={["Answer assist"]}
          onClose={() => closed++}
        />
      ),
    }),
    history: createMemoryHistory({ initialEntries: ["/signals"] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole("region", { name: "参照" });
};
const references = () => screen.getByRole("region", { name: "参照" });
const hrefs = () =>
  within(references())
    .getAllByRole("link")
    .map((a) => a.getAttribute("href"));
const prototype = () => screen.getByRole("region", { name: "Callwell オペレーター画面" });

beforeEach(() => {
  localStorage.setItem("locale", "ja");
  closed = 0;
});
afterEach(cleanup);

describe("signal branches", () => {
  test("shows the voice, three branches, and the first branch's prototype", async () => {
    await open();
    expect(screen.getByText("3 回窓口を回された")).toBeDefined();
    expect(screen.getByText("→ Answer assist")).toBeDefined();
    expect(document.querySelectorAll("[data-branch]")).toHaveLength(3);
    expect(screen.getByRole("button", { name: /分岐 A/ }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.getByText("取り消し · 転送と重複")).toBeDefined();
    expect(within(prototype()).getByText(/免責額 \$500/)).toBeDefined();
  });

  test("branch A keeps an answer per question", async () => {
    await open();
    fireEvent.click(
      within(prototype()).getByRole("button", { name: "理学療法は補償されますか？" }),
    );
    expect(prototype().querySelectorAll("[data-answer]")).toHaveLength(2);
    expect(within(prototype()).getByText("この通話の答え 2 件")).toBeDefined();
    fireEvent.click(within(prototype()).getAllByRole("button", { name: "お客さまに伝えた" })[0]!);
    expect(within(prototype()).getByText("伝えた · 転送なし")).toBeDefined();
  });

  test("branch B overwrites the answer when the next question comes", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: /分岐 B/ }));
    fireEvent.click(
      within(prototype()).getByRole("button", { name: "理学療法は補償されますか？" }),
    );
    expect(within(prototype()).getByRole("status").textContent).toContain("上書き");
    expect(within(prototype()).getByText("この通話の答え 1 件")).toBeDefined();
  });

  test("branch C is struck and its directory only transfers", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: /分岐 C/ }));
    expect(screen.getByText(/この分岐は取り消しました/)).toBeDefined();
    fireEvent.change(within(prototype()).getByRole("textbox", { name: "担当者を探す" }), {
      target: { value: "zzz" },
    });
    expect(within(prototype()).getByText("当てはまる担当者はいません。")).toBeDefined();
    fireEvent.change(within(prototype()).getByRole("textbox", { name: "担当者を探す" }), {
      target: { value: "" },
    });
    fireEvent.click(within(prototype()).getAllByRole("button", { name: "転送する" })[0]!);
    expect(within(prototype()).getByText("転送 1 回")).toBeDefined();
  });

  test("each branch links the World and Org Ontology it draws on", async () => {
    await open();
    expect(hrefs()).toContain("/world-ontology?model=zendesk-knowledge");
    expect(hrefs()).toContain("/org-ontology?object=knowledge_articles");
    fireEvent.click(screen.getByRole("button", { name: /分岐 C/ }));
    // The struck branch shows why: Callwell already has transfers.
    expect(hrefs()).toContain("/world-ontology?model=twilio-task-transfers");
    expect(hrefs()).toContain("/org-ontology?object=transfers");
    expect(hrefs()).not.toContain("/org-ontology?object=knowledge_articles");
  });

  test("the pane can take the whole screen and come back", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "全画面で開く" }));
    expect(screen.getByText("経過")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "サイドペインに戻す" }));
    expect(screen.queryByText("経過")).toBeNull();
  });

  test("closing the pane tells the page", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(closed).toBe(1);
  });
});
