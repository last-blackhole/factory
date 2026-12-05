import type { Locale } from "@kfc/shared";
import { useLocale } from "./locale.ts";

type Message = string | ((...args: never[]) => string);

// The English side has the type of the Japanese side, so a key in only one of them is a type error.
export type Messages<T extends Record<string, Message>> = { ja: T; en: T };

export const defineMessages = <T extends Record<string, Message>>(messages: Messages<T>) =>
  messages;

// The texts for the language on screen. Screens never write UI text inline.
export function useMessages<T extends Record<string, Message>>(messages: Messages<T>): T {
  const [locale] = useLocale();
  return messages[locale];
}

// Dates are written the way the language writes them. Always UTC: the API sends UTC instants.
export const formatDate = (iso: string, locale: Locale): string =>
  new Intl.DateTimeFormat(locale === "ja" ? "ja-JP" : "en-US", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(iso));
