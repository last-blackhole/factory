import { useEffect, useState } from "react";
import type { InitiativeSummary, Signal } from "@/generated/api.ts";
import { useMessages } from "@/i18n/messages.ts";
import { demoFeed, demoInitiatives } from "./demo-feed.ts";
import { signalsMessages } from "./messages.ts";
import { arrivalOrder, isoWeek, replayScores, weekEnds } from "./replay.ts";

// How long the demo waits between two voices.
const voiceMs = 100;

// The demo that advances a week at a time: each press feeds the next week's voices in, one by one,
// and the ranking moves. Screen only: the real voices and made-up ones, about 200 in all.
export function useSignalsDemo(
  real: readonly Signal[] | undefined,
  initiatives: readonly InitiativeSummary[] | undefined,
) {
  const t = useMessages(signalsMessages);
  // The week shown outside the demo: the one the page was opened in.
  const [today] = useState(() => new Date());
  // null: no demo, everything from the API is shown.
  const [arrived, setArrived] = useState<number | null>(null);
  // How many voices are in once the week being fed is over.
  const [target, setTarget] = useState(0);
  const feeding = arrived !== null && arrived < target;

  useEffect(() => {
    if (!feeding) return;
    const timer = setTimeout(() => setArrived((n) => (n ?? 0) + 1), voiceMs);
    return () => clearTimeout(timer);
  }, [feeding, arrived]);

  const extras = demoInitiatives(t.demoInitiative);
  const everyInitiative = [...(initiatives ?? []), ...extras];
  const order = arrivalOrder(demoFeed(real ?? [], everyInitiative, t.demoQuote, today));
  const active = arrived !== null;
  const latest = active ? order[Math.max(0, arrived - 1)] : undefined;

  return {
    active,
    // The voices on screen, the newest first.
    signals: active ? order.slice(0, arrived).reverse() : real,
    // The made-up initiatives in the race (none outside the demo).
    extras: active ? extras : [],
    freshId: arrived ? latest?.id : undefined,
    week: isoWeek(latest ? new Date(latest.source.fetchedAt) : today),
    scores: active ? replayScores(everyInitiative, order, arrived) : undefined,
    canAdvance: order.length > 0 && target < order.length,
    advance: () => {
      setArrived((n) => n ?? 0);
      setTarget((n) => weekEnds(order).find((end) => end > n) ?? order.length);
    },
    end: () => {
      setArrived(null);
      setTarget(0);
    },
  };
}
