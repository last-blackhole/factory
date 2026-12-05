import { useState } from "react";
import { KindDot } from "@/components/KindDot.tsx";
import { PageHead } from "@/components/PageHead.tsx";
import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group.tsx";
import { useInitiatives } from "@/components/useInitiatives.ts";
import { type Signal, useListSignals } from "@/generated/api.ts";
import { useLocale } from "@/i18n/locale.ts";
import { useMessages } from "@/i18n/messages.ts";
import { signalsMessages } from "./messages.ts";
import { RiceRanking } from "./RiceRanking.tsx";
import { SignalBranches } from "./SignalBranches.tsx";
import { SignalList } from "./SignalList.tsx";
import { useSignalsDemo } from "./useSignalsDemo.ts";
import { Loader } from "@/components/Loader.tsx";

type Props = {
  // The initiative chosen in the URL (`?initiative=`).
  selectedInitiativeId: string | undefined;
  onSelectInitiative: (id: string | undefined) => void;
};

type Kind = Signal["kind"];
// The order of the filters. Only the kinds that have a voice get one.
const kinds: Kind[] = ["deal", "interview", "inquiry", "usage", "competitor", "survey"];
// The filter that shows every kind.
const all = "all";

export function SignalsPage({ selectedInitiativeId, onSelectInitiative }: Props) {
  const t = useMessages(signalsMessages);
  const [locale] = useLocale();
  const [chosenSignalId, setChosenSignalId] = useState<string | null>(null);
  const [kind, setKind] = useState<Kind | null>(null);
  // One side is chosen at a time. The initiative comes from the URL, so the browser's back and
  // forward can bring one back without a click here: it then wins over a voice chosen meanwhile.
  const selectedSignalId = selectedInitiativeId ? null : chosenSignalId;
  const signals = useListSignals({ locale }, { query: { select: (res) => res.data.signals } });
  const initiatives = useInitiatives();

  const kindLabel = {
    deal: t.kindDeal,
    interview: t.kindInterview,
    inquiry: t.kindInquiry,
    usage: t.kindUsage,
    competitor: t.kindCompetitor,
    survey: t.kindSurvey,
  };
  const demo = useSignalsDemo(signals.data, initiatives.data);
  const fedIn = demo.signals;
  const presentKinds = kinds.filter((k) => fedIn?.some((signal) => signal.kind === k));
  const countOf = (k: Kind | null) =>
    fedIn?.filter((signal) => k === null || signal.kind === k).length ?? 0;
  const shown = fedIn?.filter((signal) => kind === null || signal.kind === kind);

  // Choosing on one side highlights what is linked on the other. No lines are drawn.
  // The API's initiatives and the ones the demo adds: a voice can be evidence for either.
  const allInitiatives = [...(initiatives.data ?? []), ...demo.extras];
  const selectedSignal = fedIn?.find((signal) => signal.id === selectedSignalId);
  const highlightedInitiativeIds = new Set(selectedSignal?.initiativeIds);
  const highlightedSignalIds = new Set(
    (selectedInitiativeId &&
      fedIn
        ?.filter((signal) => signal.initiativeIds.includes(selectedInitiativeId))
        .map((signal) => signal.id)) ||
      [],
  );

  const selectSignal = (id: string) => {
    onSelectInitiative(undefined);
    setChosenSignalId(id === selectedSignalId ? null : id);
  };
  const selectInitiative = (id: string) => {
    setChosenSignalId(null);
    onSelectInitiative(id === selectedInitiativeId ? undefined : id);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        title={t.title}
        meta={fedIn && t.counts(fedIn.length, presentKinds.length)}
        actions={
          presentKinds.length > 0 && (
            <ToggleGroup
              aria-label={t.filter}
              variant="chip"
              size="sm"
              spacing={1}
              className="flex-wrap rounded-full bg-muted p-0.5"
              value={[kind ?? all]}
              onValueChange={([next]) => {
                // One filter is always on: pressing the one that is on keeps it.
                if (next !== undefined) setKind(kinds.find((k) => k === next) ?? null);
              }}
            >
              <ToggleGroupItem value={all}>
                {t.all}
                <span aria-hidden className="text-xs text-muted-foreground tabular-nums">
                  {countOf(null)}
                </span>
              </ToggleGroupItem>
              {presentKinds.map((k) => (
                <ToggleGroupItem key={k} value={k} className="gap-1.5">
                  <KindDot kind={k} />
                  {kindLabel[k]}
                  <span aria-hidden className="text-xs text-muted-foreground tabular-nums">
                    {countOf(k)}
                  </span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="voices-heading" className="flex flex-col gap-3">
          <h2 id="voices-heading" className="sr-only">
            {t.voicesHeading}
          </h2>
          {signals.isPending && <Loader label={t.loading} />}
          {signals.isError && (
            <Alert variant="destructive">
              <AlertDescription>{t.loadFailed}</AlertDescription>
            </Alert>
          )}
          {fedIn?.length === 0 && <p className="text-sm text-muted-foreground">{t.empty}</p>}
          {shown && shown.length > 0 && (
            <SignalList
              signals={shown}
              initiatives={allInitiatives}
              kindLabel={kindLabel}
              selectedId={selectedSignalId}
              highlightedIds={highlightedSignalIds}
              freshId={demo.freshId}
              onSelect={selectSignal}
            />
          )}
        </section>

        <section aria-labelledby="initiatives-heading">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2 id="initiatives-heading">{t.initiativesHeading}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex justify-end gap-1">
                {demo.active && (
                  <Button variant="ghost" size="sm" onClick={demo.end}>
                    {t.replayEnd}
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!demo.canAdvance}
                  onClick={demo.advance}
                >
                  {t.advanceWeek}
                </Button>
              </div>
              <RiceRanking
                selectedId={selectedInitiativeId}
                highlightedIds={highlightedInitiativeIds}
                onSelect={selectInitiative}
                week={demo.week}
                scores={demo.scores}
                extras={demo.extras}
              />
            </CardContent>
            <CardFooter className="text-xs text-muted-foreground">{t.rankingNote}</CardFooter>
          </Card>
        </section>
      </div>

      <SignalBranches
        signal={selectedSignal ?? null}
        kindLabel={kindLabel}
        linkedTitles={allInitiatives
          .filter((initiative) => selectedSignal?.initiativeIds.includes(initiative.id))
          .map((initiative) => initiative.title)}
        onClose={() => setChosenSignalId(null)}
      />
    </div>
  );
}
