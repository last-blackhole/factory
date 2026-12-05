import type { InitiativeSummary, Signal } from "@/generated/api.ts";

// A demo that plays the voices back one by one, oldest first, on the screen only (the API and D1 are
// untouched). An initiative starts at a share of its score and reaches its real score when the last
// voice that is evidence for it has arrived, so the ranking moves as the voices come in.
const startShare = 0.25;

// The voices in the order they arrived.
export const arrivalOrder = (signals: readonly Signal[]): Signal[] =>
  [...signals].sort(
    (a, b) =>
      Date.parse(a.source.fetchedAt) - Date.parse(b.source.fetchedAt) || a.id.localeCompare(b.id),
  );

// The score each initiative shows once the first `arrived` voices of `order` are in.
export function replayScores(
  initiatives: readonly InitiativeSummary[],
  order: readonly Signal[],
  arrived: number,
): Map<string, number | null> {
  const count = (signals: readonly Signal[], id: string) =>
    signals.filter((signal) => signal.initiativeIds.includes(id)).length;
  const seen = order.slice(0, arrived);
  return new Map(
    initiatives.map((initiative) => {
      const total = count(order, initiative.id);
      if (initiative.score === null || total === 0) return [initiative.id, initiative.score];
      const share = startShare + (1 - startShare) * (count(seen, initiative.id) / total);
      return [initiative.id, initiative.score * share];
    }),
  );
}

// The ISO 8601 week number: weeks start on Monday, and week 1 holds the year's first Thursday.
export function isoWeek(day: Date): number {
  const d = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
}

// How many voices of `order` are in once each of its weeks is over, week by week.
export const weekEnds = (order: readonly Signal[]): number[] =>
  order.flatMap((signal, i) => {
    const next = order[i + 1];
    const weekOf = (s: Signal) => isoWeek(new Date(s.source.fetchedAt));
    return next && weekOf(next) === weekOf(signal) ? [] : [i + 1];
  });
