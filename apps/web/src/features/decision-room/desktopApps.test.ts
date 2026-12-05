import { expect, test } from "bun:test";
import { desktopAppLink, desktopApps } from "./desktopApps.ts";

const app = (name: string) => {
  const found = desktopApps.find((candidate) => candidate.name === name);
  if (!found) throw new Error(`no app named ${name}`);
  return found;
};

test("the link carries the prompt, encoded", () => {
  expect(desktopAppLink(app("Codex"), "承認 & 決裁\n#1")).toEqual({
    url: "codex://new?prompt=%E6%89%BF%E8%AA%8D%20%26%20%E6%B1%BA%E8%A3%81%0A%231",
    carriesPrompt: true,
  });
});

test("Claude gets the app alone once it would cut the prompt short", () => {
  expect(desktopAppLink(app("Claude"), "a".repeat(14_000)).url).toStartWith(
    "claude://code/new?q=a",
  );
  expect(desktopAppLink(app("Claude"), "a".repeat(14_001))).toEqual({
    url: "claude://",
    carriesPrompt: false,
  });
});

test("Cursor gets the app alone once the encoded link passes 10,000 characters", () => {
  const prefix = "cursor://anysphere.cursor-deeplink/prompt?text=".length;
  expect(desktopAppLink(app("Cursor"), "a".repeat(10_000 - prefix)).url).toHaveLength(10_000);
  // One Japanese character is nine characters once encoded.
  expect(desktopAppLink(app("Cursor"), "承".repeat(1_200))).toEqual({
    url: "cursor://",
    carriesPrompt: false,
  });
});
