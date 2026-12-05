import { formatScore } from "@kfc/shared";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card.tsx";
import type { Candidate, ImpactCounts } from "@/generated/api.ts";
import { useMessages } from "@/i18n/messages.ts";
import { ConfidenceMeter } from "./ConfidenceMeter.tsx";
import { decisionRoomMessages } from "./messages.ts";

export const candidateLetter = (index: number) => String.fromCharCode(65 + index);

export function useApproachLabels() {
  const t = useMessages(decisionRoomMessages);
  return { extend: t.approachExtend, replace: t.approachReplace, add: t.approachAdd };
}

const countRows = ["navEntries", "concepts", "settings", "operations"] as const;

type Props = {
  baseline: ImpactCounts;
  candidates: Candidate[];
  // The option picked in the form below. Picking here picks it there.
  chosenId: string | null;
  onChoose: (candidateId: string) => void;
};

// The product impact review of the pitch: one card per option, in the order the API returns them
// (best score first), each with its RICE score and what it does to the product's UI.
export function CandidateComparison({ baseline, candidates, chosenId, onChoose }: Props) {
  const t = useMessages(decisionRoomMessages);
  const approach = useApproachLabels();
  const rowLabel = {
    navEntries: t.navEntries,
    concepts: t.concepts,
    settings: t.settings,
    operations: t.operations,
  };

  if (candidates.length === 0) {
    return <p className="text-sm text-muted-foreground">{t.noCandidates}</p>;
  }

  const someChosen = candidates.some((candidate) => candidate.id === chosenId);

  // The change against today is written out, not only coloured.
  const delta = (planned: number, current: number) => {
    if (planned === current) return "±0";
    return planned > current ? `+${planned - current}` : `−${current - planned}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t.reviewCaption}</p>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {candidates.map((candidate, index) => {
          const chosen = candidate.id === chosenId;
          const dimmed = someChosen && !chosen;
          return (
            <li
              key={candidate.id}
              data-candidate-id={candidate.id}
              data-chosen={chosen}
              data-dimmed={dimmed}
            >
              <Card
                className={cn(
                  "h-full transition-[opacity,box-shadow] duration-200",
                  chosen && "ring-2 ring-brand",
                  dimmed && "opacity-60",
                )}
              >
                <CardHeader>
                  <CardTitle className="text-xl">
                    <h3>{approach[candidate.approach]}</h3>
                  </CardTitle>
                  <CardDescription>
                    <span className="font-mono text-xs">{candidateLetter(index)}</span>{" "}
                    {candidate.title}
                  </CardDescription>
                  <CardAction className="text-right">
                    <p className="font-heading text-4xl leading-none tabular-nums">
                      {formatScore(candidate.score)}
                    </p>
                    <p className="text-xs text-muted-foreground">{t.rice}</p>
                  </CardAction>
                  <div className="flex flex-wrap items-center gap-2">
                    {index === 0 && <Badge variant="info">★ {t.topCandidate}</Badge>}
                    <ConfidenceMeter confidence={candidate.rice.confidence} />
                  </div>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col gap-4">
                  <Wire approach={candidate.approach} />
                  <dl className="divide-y">
                    {countRows.map((key) => {
                      const planned = candidate.planned[key];
                      const current = baseline[key];
                      return (
                        <div
                          key={key}
                          data-better={planned < current}
                          data-worse={planned > current}
                          className={cn(
                            row,
                            planned < current && "*:[dd]:text-brand",
                            planned > current && "*:[dd]:text-destructive",
                          )}
                        >
                          <dt>{rowLabel[key]}</dt>
                          <dd>
                            {key === "operations" ? (
                              t.operationsChange(current, planned)
                            ) : (
                              <>
                                <span className="sr-only">{t.countChange(current, planned)} </span>
                                {delta(planned, current)}
                              </>
                            )}
                          </dd>
                        </div>
                      );
                    })}
                    <div className={row}>
                      <dt>{t.riceValues}</dt>
                      <dd className="font-mono text-xs font-normal">
                        {candidate.rice.reach}/{candidate.rice.impact}/{candidate.rice.confidence}/
                        {candidate.rice.effort}
                      </dd>
                    </div>
                  </dl>
                </CardContent>

                <CardFooter>
                  <Button
                    variant={chosen ? "default" : "outline"}
                    className="w-full"
                    aria-pressed={chosen}
                    aria-label={t.chooseThis(candidateLetter(index), candidate.title)}
                    onClick={() => onChoose(candidate.id)}
                  >
                    {chosen ? `✓ ${t.chosen}` : t.choose}
                  </Button>
                </CardFooter>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const row =
  "flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0 *:[dd]:font-medium *:[dd]:whitespace-nowrap *:[dd]:tabular-nums";
const bar = "h-2 rounded-sm bg-foreground/10";
const fresh = "rounded-sm bg-brand";

// Decorative: a small wireframe of the product (a navigation and a content pane) with the accent
// where the option lands. The rows beside it say the same in words.
function Wire({ approach }: { approach: Candidate["approach"] }) {
  return (
    <div
      aria-hidden
      className="grid min-h-28 grid-cols-[30%_1fr] overflow-hidden rounded-xl border bg-background"
    >
      <div className="grid content-start gap-2 border-r p-2.5">
        <div className={bar} />
        <div className={bar} />
        <div className={bar} />
        {/* Replace: one entry goes away. Add alongside: a new entry. */}
        {approach !== "replace" && <div className={bar} />}
        {approach === "add" && <div className={cn(fresh, "h-2")} />}
      </div>
      <div className="grid content-start gap-2 p-2.5">
        <div className={cn(bar, "w-7/12")} />
        {/* Replace: the content itself changes. */}
        <div className={approach === "replace" ? cn(fresh, "h-2") : bar} />
        <div className={cn(bar, "w-3/4")} />
        {/* Extend what exists: a new control inside the screen that is already there. */}
        {approach === "extend" && <div className={cn(fresh, "h-5 w-1/2")} />}
      </div>
    </div>
  );
}
