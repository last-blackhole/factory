import type { Locale } from "@kfc/shared";
import { atom, useAtom } from "jotai";

export const localeStorageKey = "locale";

export const defaultLocale: Locale = "en";

// What is saved wins. With nothing saved: English, whatever the browser's language is.
export function detectLocale(): Locale {
  const saved = localStorage.getItem(localeStorageKey);
  if (saved === "ja" || saved === "en") return saved;
  return defaultLocale;
}

// null until the user picks one: the saved or detected language is read then, once per store.
const pickedLocaleAtom = atom<Locale | null>(null);

export const localeAtom = atom(
  (get) => get(pickedLocaleAtom) ?? detectLocale(),
  (_get, set, next: Locale) => {
    localStorage.setItem(localeStorageKey, next);
    set(pickedLocaleAtom, next);
  },
);

export const useLocale = () => useAtom(localeAtom);
