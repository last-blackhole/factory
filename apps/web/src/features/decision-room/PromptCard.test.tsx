import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PromptCard } from "./PromptCard.tsx";

// Longer than Claude's link can carry, so "Claude で開く" has only the clipboard to hand it over.
const longPrompt = "a".repeat(14_001);
const decision = {
  id: "LB-1",
  initiativeId: "room",
  conclusion: "build" as const,
  candidateId: "room-a",
  reason: "操作が減る",
  scheduledOn: "2026-12-19",
  judgedOn: "2027-01-16",
  decidedBy: "taiki",
  decidedAt: "2026-12-04T00:00:00.000Z",
  prompt: longPrompt,
};

let open: ReturnType<typeof mock>;
let beacon: ReturnType<typeof mock>;

// The names of the behavior events sent so far.
const sentEvents = async () =>
  Promise.all(
    beacon.mock.calls.map(
      async ([, blob]) => (JSON.parse(await (blob as Blob).text()) as { name: string }).name,
    ),
  );

const useClipboard = (writeText: () => Promise<void>) =>
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

// Clicks "Claude で開く" and says whether the link was left to navigate by itself.
const openInClaude = async () => {
  fireEvent.click(screen.getByRole("button", { name: "アプリで開く" }));
  const item = await screen.findByRole("menuitem", { name: "Claude で開く" });
  expect(item.getAttribute("href")).toBe("claude://");
  let navigated = true;
  await act(async () => {
    navigated = fireEvent.click(item);
  });
  return navigated;
};

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("locale", "ja");
  open = mock();
  window.open = open as unknown as typeof window.open;
  beacon = mock(() => true);
  Object.defineProperty(navigator, "sendBeacon", { value: beacon, configurable: true });
  render(<PromptCard decision={decision} />);
});
afterEach(cleanup);

test("a prompt too long for the link opens the app once the copy has worked", async () => {
  useClipboard(() => Promise.resolve());

  expect(await openInClaude()).toBe(false);

  expect(screen.getByRole("status").textContent).toBe("コピーしました");
  expect(open).toHaveBeenCalledWith("claude://", "_self");
  expect(await sentEvents()).toEqual(["prompt_copied"]);
});

test("the copy button records that the prompt was copied", async () => {
  useClipboard(() => Promise.resolve());

  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "コピー" }));
  });

  expect(screen.getByRole("status").textContent).toBe("コピーしました");
  expect(await sentEvents()).toEqual(["prompt_copied"]);
});

test("a prompt too long for the link does not open the app when the copy is refused", async () => {
  useClipboard(() => Promise.reject(new Error("denied")));

  expect(await openInClaude()).toBe(false);

  expect(screen.getByRole("alert").textContent).toContain("コピーできませんでした");
  expect(open).not.toHaveBeenCalled();
  expect(beacon).not.toHaveBeenCalled();
});

test("the prompt starts folded and opens from its heading", () => {
  const toggle = screen.getByRole("button", { name: "プロンプト" });
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(screen.getByTestId("prompt").hidden).toBe(true);

  fireEvent.click(toggle);

  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByTestId("prompt").hidden).toBe(false);
});
