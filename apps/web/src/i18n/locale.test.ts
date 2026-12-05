import { beforeEach, describe, expect, test } from "bun:test";
import { createStore } from "jotai";
import { detectLocale, localeAtom, localeStorageKey } from "./locale.ts";
import { formatDate } from "./messages.ts";

beforeEach(() => localStorage.clear());

describe("locale", () => {
  test("a saved language wins over the default", () => {
    localStorage.setItem(localeStorageKey, "ja");
    expect(detectLocale()).toBe("ja");
  });

  test("starts in English when nothing is saved, even in a Japanese browser", () => {
    const language = Object.getOwnPropertyDescriptor(navigator, "language");
    Object.defineProperty(navigator, "language", { value: "ja-JP", configurable: true });
    try {
      expect(detectLocale()).toBe("en");
    } finally {
      if (language) Object.defineProperty(navigator, "language", language);
      else Reflect.deleteProperty(navigator, "language");
    }
  });

  test("ignores a saved value that is not a language", () => {
    localStorage.setItem(localeStorageKey, "fr");
    expect(detectLocale()).toBe("en");
  });

  test("the atom reads the saved language and saves a change", () => {
    localStorage.setItem(localeStorageKey, "ja");
    const store = createStore();
    expect(store.get(localeAtom)).toBe("ja");
    store.set(localeAtom, "en");
    expect(store.get(localeAtom)).toBe("en");
    expect(localStorage.getItem(localeStorageKey)).toBe("en");
  });

  test("writes dates the way each language does", () => {
    expect(formatDate("2026-12-01T00:00:00.000Z", "ja")).toBe("2026/12/01");
    expect(formatDate("2026-12-01T00:00:00.000Z", "en")).toBe("Dec 1, 2026");
  });
});
