import { formatScore } from "@kfc/shared";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import type { CSSProperties } from "react";
import { Button } from "@/components/ui/button.tsx";
import { initiativeMessages } from "@/components/initiative-messages.ts";
import { InitiativesFallback } from "@/components/InitiativesFallback.tsx";
import { useInitiatives } from "@/components/useInitiatives.ts";
import type { InitiativeSummary } from "@/generated/api.ts";
import { useMessages } from "@/i18n/messages.ts";
import { isDemoInitiative } from "./demo-feed.ts";
import { signalsMessages } from "./messages.ts";

type Props = {
  // Marked as chosen (the `?initiative=` of the Signals screen).
  selectedId: string | undefined;
  // Marked as linked to the voice chosen on the other side.
  highlightedIds: ReadonlySet<string>;
  onSelect: (id: string) => void;
  // The week shown under the ranking.
  week: number;
  // Scores to show in place of the API's (the replay). The rows move to their new places.
  scores?: ReadonlyMap<string, number | null> | undefined;
  // Made-up initiatives that join the race during the demo.
  extras?: readonly InitiativeSummary[];
};

// One colour per initiative, by its place in what the API sends, so it keeps its colour when it moves.
const palette = Array.from({ length: 10 }, (_, i) => `var(--entity-${i + 1})`);
// Every row has the same height, so a row can glide to its place.
const rowHeight = 44;

// The higher score first; no score last. Ties keep the API's order.
const byScore = (scoreOf: (initiative: InitiativeSummary) => number | null) => {
  return (a: InitiativeSummary, b: InitiativeSummary) => (scoreOf(b) ?? -1) - (scoreOf(a) ?? -1);
};

// The RICE ranking drawn like a race: a coloured bar per initiative, the leader's score in its colour.
export function RiceRanking({
  selectedId,
  highlightedIds,
  onSelect,
  week,
  scores,
  extras = [],
}: Props) {
  const t = useMessages(initiativeMessages);
  const s = useMessages(signalsMessages);
  const { data, isError, isPending } = useInitiatives();

  if (isPending || isError || data.length === 0) {
    return <InitiativesFallback isError={isError} isPending={isPending} />;
  }

  const rows = [...data, ...extras];
  const color = new Map(rows.map((initiative, i) => [initiative.id, palette[i % palette.length]]));
  const scoreOf = (initiative: InitiativeSummary) =>
    scores?.has(initiative.id) ? (scores.get(initiative.id) ?? null) : initiative.score;
  // The API puts the open initiatives first, in RICE order, then the agreed ones. The rows stay in
  // that order in the page; only where they are drawn follows the scores shown.
  const open = rows.filter((initiative) => initiative.status !== "agreed");
  const agreed = data.filter((initiative) => initiative.status === "agreed");
  const place = new Map(open.toSorted(byScore(scoreOf)).map((initiative, i) => [initiative.id, i]));
  const topScore = Math.max(0, ...open.map((initiative) => scoreOf(initiative) ?? 0));

  const renderRow = (initiative: InitiativeSummary, rank: number | null) => {
    const score = scoreOf(initiative);
    const selected = initiative.id === selectedId;
    const linked = highlightedIds.has(initiative.id);
    const share = rank === null ? 1 : score === null || topScore === 0 ? 0 : score / topScore;
    const style: CSSProperties & Record<"--c", string | undefined> = {
      "--c": color.get(initiative.id),
      height: rowHeight,
      ...(rank !== null && { transform: `translateY(${(rank - 1) * rowHeight}px)` }),
    };
    return (
      <li
        key={initiative.id}
        data-initiative-id={initiative.id}
        data-linked={linked}
        data-active={selected || linked}
        style={style}
        className={cn(
          "grid grid-cols-[1rem_minmax(0,1fr)_auto_auto] content-center items-center gap-x-2 gap-y-1.5 rounded-lg px-2",
          rank !== null &&
            "absolute inset-x-0 top-0 transition-transform duration-700 ease-out motion-reduce:transition-none",
          (selected || linked) && "bg-accent",
        )}
      >
        <span className="row-span-2 text-right font-mono text-xs text-muted-foreground tabular-nums">
          {rank}
        </span>
        <h3 className="min-w-0 text-sm leading-tight">
          <Button
            variant="link"
            aria-pressed={selected}
            onClick={() => onSelect(initiative.id)}
            className="block h-auto w-full truncate p-0 text-left font-normal text-foreground"
          >
            {initiative.title}
          </Button>
        </h3>
        <span
          className={cn(
            "text-sm leading-tight font-semibold tabular-nums",
            rank === 1 && score !== null && "text-(--c)",
            score === null && "text-muted-foreground",
          )}
        >
          {score === null ? "–" : formatScore(score)}
        </span>
        {/* A made-up initiative of the demo has no Decision room. */}
        {isDemoInitiative(initiative.id) ? (
          <span />
        ) : (
          <Link
            to="/decision-room/$initiativeId"
            params={{ initiativeId: initiative.id }}
            aria-label={t.openDecisionRoom}
            title={t.openDecisionRoom}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            →
          </Link>
        )}
        {/* Decorative: the score beside the title says the same. */}
        <span aria-hidden className="col-span-3 h-2 overflow-hidden rounded-full bg-muted">
          <span
            className={cn(
              "block h-full rounded-full bg-(--c) transition-[width] duration-700 ease-out motion-reduce:transition-none",
              rank === null && "opacity-40",
            )}
            style={{ width: `${Math.round(share * 100)}%` }}
          />
        </span>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <ol className="relative -mx-2" style={{ height: open.length * rowHeight }}>
        {open.map((initiative) => renderRow(initiative, (place.get(initiative.id) ?? 0) + 1))}
      </ol>
      <p
        aria-live="polite"
        className="self-end font-mono text-4xl leading-none tracking-tight text-muted-foreground/40 tabular-nums"
      >
        {s.week(week)}
      </p>
      {agreed.length > 0 && (
        <section aria-labelledby="agreed-heading" className="flex flex-col gap-1">
          <h3 id="agreed-heading" className="text-xs font-medium text-muted-foreground">
            {t.agreedHeading}
          </h3>
          <ul className="-mx-2 flex flex-col">
            {agreed.map((initiative) => renderRow(initiative, null))}
          </ul>
        </section>
      )}
    </div>
  );
}
