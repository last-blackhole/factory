import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import {
  addCandidate,
  addInitiative,
  addSignal,
  link,
  type Override,
  renderApp,
  serveApi,
} from "../../test-utils.tsx";
import { readDecideFailure } from "./apiError.ts";

let db: D1Database;
let writeText: ReturnType<typeof mock>;
let posts: unknown[];

// "room" has two options (A scores 96.0, B scores 20.0) and two pieces of evidence.
async function seed() {
  await addInitiative(db, "room");
  await addCandidate(db, "room-a", "room", { title: "案 A", approach: "extend" });
  await addCandidate(db, "room-b", "room", {
    title: "案 B",
    approach: "add",
    effort: 9.6,
    nav_entries: 6,
    operations: 4,
  });
  await addSignal(db, "s1", { quote: "承認ボタンはどこ?" });
  await addSignal(db, "s2", { quote: "決裁が止まる", kind: "deal" });
  await link(db, "s1", "room");
  await link(db, "s2", "room");
  // Nothing about it is written down, so no check passes.
  await addInitiative(db, "bare", {
    user_story_persona: null,
    user_story_job: null,
    user_story_change: null,
    objective: null,
    key_result: null,
  });
}

const serve = (override?: Override) => {
  posts = [];
  db = serveApi((path, init) => {
    if (init?.method === "POST" && path.includes("/decisions")) {
      posts.push(JSON.parse(String(init.body)));
    }
    return override?.(path, init);
  });
};

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const fillCommon = () => {
  type("理由", "操作が 7 回から 2 回に減る");
  type("決めた人", "taiki");
};

const chooseAndFill = async () => {
  fireEvent.click(await screen.findByRole("radio", { name: /A「案 A」を採用する/ }));
  fillCommon();
  type("合意した日程", "2026-12-19");
  type("成果を判定する日", "28");
};

// Opens the menu beside the copy button and picks one of its apps.
const openIn = async (item: string) => {
  fireEvent.click(screen.getByRole("button", { name: "アプリで開く" }));
  const menuItem = await screen.findByRole("menuitem", { name: item });
  // The copy settles in a microtask, so the click is awaited inside act.
  await act(async () => {
    fireEvent.click(menuItem);
  });
};

beforeEach(async () => {
  localStorage.clear();
  localStorage.setItem("locale", "ja");
  writeText = mock(() => Promise.resolve());
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  serve();
  await seed();
});
afterEach(cleanup);

describe("decision room", () => {
  test("shows the evidence, the options with their scores, and the Gate as the API returns them", async () => {
    const { container } = renderApp("/decision-room/room");

    expect(await screen.findByRole("heading", { name: "施策 room" })).toBeDefined();
    expect(screen.getByText("レビュー中")).toBeDefined();
    expect(screen.getByText("根拠(2 件)")).toBeDefined();
    expect(screen.getByText("承認ボタンはどこ?")).toBeDefined();
    expect(screen.getByText("決裁が止まる")).toBeDefined();
    expect(screen.getByText("商談")).toBeDefined();

    // The best score comes first and carries the mark; the counts are compared with today's.
    const headers = [...container.querySelectorAll("[data-candidate-id]")].map((th) =>
      th.getAttribute("data-candidate-id"),
    );
    expect(headers).toEqual(["room-a", "room-b"]);
    expect(screen.getAllByText("★ 最高点")).toHaveLength(1);
    const card = (id: string) =>
      within(container.querySelector(`[data-candidate-id="${id}"]`) as HTMLElement);
    expect(card("room-a").getByText("96.0")).toBeDefined();
    expect(card("room-b").getByText("20.0")).toBeDefined();
    expect(card("room-a").getByText("7 回 → 2 回")).toBeDefined();
    expect(card("room-b").getByText("+1")).toBeDefined();
    expect(card("room-a").getByText("120/2/0.8/2")).toBeDefined();

    const gate = (key: string) =>
      container.querySelector(`[data-gate="${key}"]`)?.getAttribute("data-passed");
    expect(["userStory", "alignment", "reuse", "evidence"].map(gate)).toEqual([
      "true",
      "true",
      "true",
      "true",
    ]);
    expect((screen.getByRole("button", { name: "合意する" }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  test("names the missing checks and keeps the agree button off", async () => {
    renderApp("/decision-room/bare");

    expect(await screen.findByRole("heading", { name: "施策 bare" })).toBeDefined();
    expect(screen.getByRole("note").textContent).toBe(
      "足りない確認: ユーザーストーリー, 全体との整合, 既存の再利用, 根拠。そろうまで合意できません。",
    );
    expect(screen.getByText("案がまだありません。")).toBeDefined();
    expect(screen.getByText("根拠はまだありません。")).toBeDefined();
    expect((screen.getByRole("button", { name: "合意する" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  test("agrees on an option, shows the prompt and copies it", async () => {
    const { container } = renderApp("/decision-room/room");
    await chooseAndFill();
    // The conclusion that goes with the option is shown beside it.
    expect(screen.getByText(/→ 既存を活かす/)).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "合意する" }));

    const prompt = await screen.findByTestId("prompt");
    expect(posts).toEqual([
      {
        choice: "adopt",
        candidateId: "room-a",
        scheduledOn: "2026-12-19",
        judgedOn: "2027-01-16",
        reason: "操作が 7 回から 2 回に減る",
        decidedBy: "taiki",
        locale: "ja",
      },
    ]);
    expect(prompt.textContent).toContain("[LB-1]");
    expect(container.querySelector('[data-decision-id="LB-1"]')).not.toBeNull();
    expect(screen.getByText("合意")).toBeDefined();
    expect(localStorage.getItem("decidedBy")).toBe("taiki");

    // Copying is the button itself: one click, no menu.
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "コピー" }));
    });
    expect(await screen.findByRole("status")).toBeDefined();
    expect(writeText).toHaveBeenCalledWith(prompt.textContent);
  });

  test.each([
    ["Codex で開く", "codex://new?prompt="],
    ["Claude で開く", "claude://code/new?q="],
    ["Cursor で開く", "cursor://anysphere.cursor-deeplink/prompt?text="],
  ])(
    "%s links to the desktop app with the prompt in its input, and copies it",
    async (item, url) => {
      renderApp("/decision-room/room");
      await chooseAndFill();
      fireEvent.click(screen.getByRole("button", { name: "合意する" }));
      const prompt = await screen.findByTestId("prompt");

      fireEvent.click(screen.getByRole("button", { name: "アプリで開く" }));
      const link = await screen.findByRole("menuitem", { name: item });
      expect(link.getAttribute("href")).toBe(
        `${url}${encodeURIComponent(prompt.textContent ?? "")}`,
      );
      await act(async () => {
        fireEvent.click(link);
      });

      expect(writeText).toHaveBeenCalledWith(prompt.textContent);
      expect(screen.getByRole("status")).toBeDefined();
    },
  );

  test("says so when the clipboard refuses", async () => {
    writeText = mock(() => Promise.reject(new Error("denied")));
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    renderApp("/decision-room/room");
    await chooseAndFill();
    fireEvent.click(screen.getByRole("button", { name: "合意する" }));
    await screen.findByTestId("prompt");

    await openIn("Codex で開く");

    expect((await screen.findByRole("alert")).textContent).toContain("コピーできませんでした");
  });

  test("a small trial sends the trial choice, and needs an option first", async () => {
    renderApp("/decision-room/room");
    const trial = await screen.findByRole("checkbox", { name: "小さく試す" });
    expect(trial.getAttribute("aria-disabled") ?? trial.hasAttribute("disabled")).toBeTruthy();

    await chooseAndFill();
    const box = screen.getByRole("checkbox", { name: "小さく試す" });
    // happy-dom toggles twice when the visible box sits in a label; the E2E run clicks it for real.
    fireEvent.click(box.nextElementSibling ?? box);
    expect(box.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "合意する" }));

    await screen.findByTestId("prompt");
    expect(posts[0]).toMatchObject({ choice: "trial", candidateId: "room-a" });
  });

  test("the agreed date starts at today", async () => {
    renderApp("/decision-room/room");
    const input = (await screen.findByLabelText("合意した日程")) as HTMLInputElement;
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    expect(input.value).toBe(
      `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    );
  });

  test("decides not to build: no dates, no prompt, no copy", async () => {
    renderApp("/decision-room/room");
    fireEvent.click(await screen.findByRole("radio", { name: "作らない" }));
    expect(screen.queryByLabelText("合意した日程")).toBeNull();
    fillCommon();

    fireEvent.click(screen.getByRole("button", { name: "作らないと決める" }));

    expect(
      await screen.findByText("「作らない」の決定には、プロンプトはありません。"),
    ).toBeDefined();
    expect(posts).toEqual([
      {
        choice: "dont_build",
        reason: "操作が 7 回から 2 回に減る",
        decidedBy: "taiki",
        locale: "ja",
      },
    ]);
    expect(screen.queryByRole("button", { name: "コピー" })).toBeNull();
    expect(screen.queryByRole("button", { name: "アプリで開く" })).toBeNull();
  });

  test("asks for everything before it sends", async () => {
    renderApp("/decision-room/room");
    fireEvent.click(await screen.findByRole("radio", { name: /A「案 A」を採用する/ }));
    fireEvent.click(screen.getByRole("button", { name: "合意する" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "すべての項目を選択・入力してください。",
    );
    expect(posts).toEqual([]);
  });

  test("deciding again replaces the decision and keeps the earlier number", async () => {
    renderApp("/decision-room/room");
    await chooseAndFill();
    fireEvent.click(screen.getByRole("button", { name: "合意する" }));
    await screen.findByTestId("prompt");

    fireEvent.click(screen.getByRole("radio", { name: "作らない" }));
    type("理由", "やはりやめる");
    fireEvent.click(screen.getByRole("button", { name: "作らないと決める" }));

    expect(await screen.findByText("決定 LB-2")).toBeDefined();
    expect(screen.queryByText("決定 LB-1")).toBeNull();
    expect(screen.getByText("決め直すと、新しい決定が前の決定を置き換えます。")).toBeDefined();
  });

  test("deciding on an option's card picks it in the form", async () => {
    const { container } = renderApp("/decision-room/room");
    fireEvent.click(await screen.findByRole("button", { name: /^B「.+」に決める$/ }));

    const chosen = (id: string) =>
      container.querySelector(`[data-candidate-id="${id}"]`)?.getAttribute("data-chosen");
    expect([chosen("room-a"), chosen("room-b")]).toEqual(["false", "true"]);
    expect(screen.getByRole("radio", { name: /^B「/ }).getAttribute("aria-checked")).toBe("true");

    // The form picks the card too.
    fireEvent.click(screen.getByRole("radio", { name: /^A「/ }));
    expect([chosen("room-a"), chosen("room-b")]).toEqual(["true", "false"]);
  });

  test("switches to English and keeps the scores", async () => {
    renderApp("/decision-room/room");
    await screen.findByRole("heading", { name: "施策 room" });

    fireEvent.click(screen.getByRole("button", { name: "EN" }));

    expect(await screen.findByRole("heading", { name: "EN 施策 room" })).toBeDefined();
    expect(screen.getByText("Compare the options")).toBeDefined();
    expect(screen.getByText("Evidence (2)")).toBeDefined();
    expect(screen.getByText("96.0")).toBeDefined();
    expect(screen.getByRole("button", { name: "Agree" })).toBeDefined();
  });

  test("the prompt is written in the language on screen", async () => {
    localStorage.setItem("locale", "en");
    renderApp("/decision-room/room");
    fireEvent.click(await screen.findByRole("radio", { name: /Adopt A/ }));
    type("Reason", "Fewer steps");
    type("Decided by", "taiki");
    type("Agreed date", "2026-12-19");
    type("Date to judge the result", "14");
    fireEvent.click(screen.getByRole("button", { name: "Agree" }));

    await screen.findByTestId("prompt");
    expect(posts[0]).toMatchObject({ locale: "en", judgedOn: "2027-01-02" });
    expect(screen.getByText("Decision LB-1")).toBeDefined();
  });

  test("shows the missing checks when the API refuses with the Gate", async () => {
    serve((_path, init) =>
      init?.method === "POST"
        ? Response.json(
            {
              error: "gate_not_passed",
              gate: { userStory: true, alignment: false, reuse: true, evidence: true },
            },
            { status: 409 },
          )
        : undefined,
    );
    await seed();
    renderApp("/decision-room/room");
    await chooseAndFill();

    fireEvent.click(screen.getByRole("button", { name: "合意する" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "合意できませんでした。足りない確認: 全体との整合",
    );
  });

  test.each([
    ["decision_conflict", 409, "同時に別の決定が登録されました。もう一度試してください。"],
    [
      "measurement_required",
      400,
      "この施策には測り方が決まっていないため、「作る」とは決められません。",
    ],
    [
      "invalid_decision",
      400,
      "選んだ案は、この施策の案ではありません。画面を再読み込みしてください。",
    ],
    ["boom", 500, "合意できませんでした。もう一度試してください。"],
  ])("says what went wrong on %s", async (error, status, text) => {
    serve((_path, init) =>
      init?.method === "POST" ? Response.json({ error }, { status }) : undefined,
    );
    await seed();
    renderApp("/decision-room/room");
    await chooseAndFill();

    fireEvent.click(screen.getByRole("button", { name: "合意する" }));

    expect((await screen.findByRole("alert")).textContent).toBe(text);
  });

  test("says so for an initiative that does not exist, and when loading fails", async () => {
    const { router } = renderApp("/decision-room/missing");
    expect(await screen.findByText("この施策は見つかりません。")).toBeDefined();
    fireEvent.click(screen.getByRole("link", { name: "施策の一覧へ戻る" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/decision-room"));
    cleanup();

    serve(() => new Response("boom", { status: 500 }));
    renderApp("/decision-room/room");
    expect((await screen.findByRole("alert")).textContent).toContain("読み込めませんでした");
  });
});

describe("ledger of decisions", () => {
  test("lists the current decision of each decided initiative, newest first", async () => {
    const { container } = renderApp("/decision-room/room");
    await chooseAndFill();
    fireEvent.click(screen.getByRole("button", { name: "合意する" }));
    await screen.findByTestId("prompt");

    fireEvent.click(screen.getByRole("button", { name: "その他" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "記録" }));

    const row = await waitFor(() => {
      const found = container.querySelector('li[data-decision-id="LB-1"]');
      if (!found) throw new Error("no row yet");
      return found;
    });
    expect(row.textContent).toContain("施策 room");
    expect(row.textContent).toContain("既存を活かす");
    expect(row.textContent).toContain("taiki");
    // The card says what the decision stands on: the evidence, the score and the reason.
    expect(row.textContent).toContain("決定 · LB-1");
    expect(row.textContent).toMatch(/根拠 \d+ 件 · RICE [\d.]+ · 理由つき/);
  });
});

describe("reading an API error", () => {
  test("anything that is not an answer of the API is 'other'", () => {
    expect(readDecideFailure(new Error("x"))).toEqual({ kind: "other" });
  });
});
