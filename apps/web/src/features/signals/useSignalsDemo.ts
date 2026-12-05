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
  const weekOf = (signal: Signal | undefined) =>
    isoWeek(signal ? new Date(signal.source.fetchedAt) : today);
  const controls = {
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

  if (arrived === null) {
    // Outside the demo: what the API sends, in the week the page was opened in.
    return {
      ...controls,
      active: false,
      signals: real,
      extras: [] as InitiativeSummary[],
      freshId: undefined,
      week: weekOf(undefined),
      scores: undefined,
    };
  }
  return {
    ...controls,
    active: true,
    // The voices on screen, the newest first.
    signals: order.slice(0, arrived).reverse(),
    // The made-up initiatives in the race.
    extras,
    freshId: order[arrived - 1]?.id,
    // The week being fed: it changes as soon as the button is pressed, before its voices are in.
    week: weekOf(order[Math.max(0, target - 1)]),
    scores: replayScores(everyInitiative, order, arrived),
  };
}
