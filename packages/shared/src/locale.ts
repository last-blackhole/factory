import * as z from "zod";

// The language a prompt is written in. The screen sends the one it is showing.
export const locales = ["ja", "en"] as const;
export const localeSchema = z.enum(locales);
export type Locale = z.output<typeof localeSchema>;
