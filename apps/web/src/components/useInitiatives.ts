import { useListInitiatives } from "@/generated/api.ts";
import { useLocale } from "@/i18n/locale.ts";

// The initiatives in the order the API returns them, in the language on screen.
// The web never sorts or scores: it shows what the API sends.
export function useInitiatives() {
  const [locale] = useLocale();
  return useListInitiatives({ locale }, { query: { select: (res) => res.data.initiatives } });
}
