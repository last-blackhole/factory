import type { Locale } from "@kfc/shared";

// The one place that picks a language when a row with `_ja` and `_en` columns becomes a type.
export const pick = <T>(locale: Locale, ja: T, en: T): T => (locale === "ja" ? ja : en);
