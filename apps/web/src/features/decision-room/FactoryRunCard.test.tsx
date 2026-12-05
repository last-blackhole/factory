// The factory card in the Decision room (ADR 0054), against the real API routes.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { insertRow } from "@kfc/api/test-support";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import {
  addCandidate,
  addInitiative,
  type Override,
  renderApp,
  serveApi,
} from "../../test-utils.tsx";

let db: D1Database;

// "room" has a decision to build, LB-1, so the card shows.
const seed = async (override?: Override) => {
  db = serveApi(override);
  await addInitiative(db, "room", { status: "agreed" });
  await addCandidate(db, "room-a", "room");
  await insertRow(db, "initiative_decisions", {
    number: 1,
    initiative_id: "room",
    candidate_id: "room-a",
    conclusion: "build",
    reason: "根拠がある",
    scheduled_on: "2026-12-05",
    judged_on: "2026-12-19",
    decided_by: "taiki",
    decided_at: Date.now(),
    prompt: "作って",
  });
};

const addRun = (sessionId: string, startedAt: number) =>
  insertRow(db, "factory_runs", {
    session_id: sessionId,
    decision_number: 1,
    session_url: `https://claude.ai/code/${sessionId}`,
    started_at: startedAt,
  });

const card = async () =>
  (await screen.findByText("factory", { selector: "[data-slot=card-title]" })).closest<HTMLElement>(
    "[data-slot=card]",
  ) ?? document.body;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("locale", "ja");
});
afterEach(cleanup);

test("says the routine is not set up when the start answers 503, and records nothing", async () => {
  await seed();
  renderApp("/decision-room/room");
  const factory = await card();
  expect(within(factory).getByText("まだ起動していません。")).toBeTruthy();

  fireEvent.click(within(factory).getByRole("button", { name: "factory を起動" }));

  expect(await within(factory).findByText(/routine が設定されていません/)).toBeTruthy();
  expect(within(factory).getByText("まだ起動していません。")).toBeTruthy();
});

test("says the routine refused when the start answers 502", async () => {
  await seed((path, init) =>
    init?.method === "POST" && path.endsWith("/runs")
      ? Response.json({ error: "fire_failed" }, { status: 502 })
      : undefined,
  );
  renderApp("/decision-room/room");
  fireEvent.click(within(await card()).getByRole("button", { name: "factory を起動" }));
  expect(await screen.findByText(/routine を起動できませんでした/)).toBeTruthy();
});

test("shows a running session and blocks a second start", async () => {
  await seed();
  await addRun("session_1", Date.now());
  renderApp("/decision-room/room");
  const factory = await card();

  expect(await within(factory).findByText("実行中")).toBeTruthy();
  expect(within(factory).getByRole("link", { name: "セッションを開く" }).getAttribute("href")).toBe(
    "https://claude.ai/code/session_1",
  );
  expect(
    within(factory).getByRole("button", { name: "factory を起動" }).hasAttribute("disabled"),
  ).toBe(true);
});

test("shows the pull request a run reported, and allows the next start", async () => {
  await seed();
  const startedAt = Date.now() - 60_000;
  await addRun("session_1", startedAt);
  await insertRow(db, "decision_results", {
    id: "r1",
    decision_number: 1,
    workspace: "acme",
    outcome: "completed",
    pull_requests: JSON.stringify(["https://github.com/o/r/pull/7"]),
    reported_at: startedAt + 1000,
  });
  renderApp("/decision-room/room");
  const factory = await card();

  expect(await within(factory).findByText("PR 作成済み")).toBeTruthy();
  expect(
    within(factory)
      .getByRole("link", { name: "https://github.com/o/r/pull/7" })
      .getAttribute("href"),
  ).toBe("https://github.com/o/r/pull/7");
  expect(
    within(factory).getByRole("button", { name: "factory を起動" }).hasAttribute("disabled"),
  ).toBe(false);
});

test("calls a run that never came back no_response", async () => {
  await seed();
  await addRun("session_1", Date.now() - 7 * 60 * 60 * 1000);
  renderApp("/decision-room/room");
  const factory = await card();
  expect(await within(factory).findByText("応答なし")).toBeTruthy();
  expect(within(factory).getByText("PR はまだありません。")).toBeTruthy();
});
