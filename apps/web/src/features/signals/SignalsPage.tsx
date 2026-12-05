import { useState } from "react";
import { PageHead } from "@/components/PageHead.tsx";
import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group.tsx";
import { InitiativeList } from "@/components/InitiativeList.tsx";
import { useInitiatives } from "@/components/useInitiatives.ts";
import { type Signal, useListSignals } from "@/generated/api.ts";
import { useLocale } from "@/i18n/locale.ts";
import { useMessages } from "@/i18n/messages.ts";
import { signalsMessages } from "./messages.ts";
import { SignalBranches } from "./SignalBranches.tsx";
import { SignalList } from "./SignalList.tsx";

type Props = {
  // The initiative chosen in the URL (`?initiative=`).
  selectedInitiativeId: string | undefined;
  onSelectInitiative: (id: string | undefined) => void;
};

type Kind = Signal["kind"];
// The order of the filters. Only the kinds that have a voice get one.
const kinds: Kind[] = ["deal", "interview", "inquiry", "usage", "competitor"];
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
  };
  const presentKinds = kinds.filter((k) => signals.data?.some((signal) => signal.kind === k));
  const shown = signals.data?.filter((signal) => kind === null || signal.kind === kind);

  // Choosing on one side highlights what is linked on the other. No lines are drawn.
  const selectedSignal = signals.data?.find((signal) => signal.id === selectedSignalId);
  const highlightedInitiativeIds = new Set(selectedSignal?.initiativeIds);
  const highlightedSignalIds = new Set(
    (selectedInitiativeId &&
      signals.data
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
        meta={signals.data && t.counts(signals.data.length, presentKinds.length)}
        actions={
          presentKinds.length > 0 && (
            <ToggleGroup
              aria-label={t.filter}
              variant="outline"
              size="sm"
              className="flex-wrap"
              value={[kind ?? all]}
              onValueChange={([next]) => {
                // One filter is always on: pressing the one that is on keeps it.
                if (next !== undefined) setKind(kinds.find((k) => k === next) ?? null);
              }}
            >
              <ToggleGroupItem value={all}>{t.all}</ToggleGroupItem>
              {presentKinds.map((k) => (
                <ToggleGroupItem key={k} value={k}>
                  {kindLabel[k]}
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
          {signals.isPending && <p className="text-sm text-muted-foreground">{t.loading}</p>}
          {signals.isError && (
            <Alert variant="destructive">
              <AlertDescription>{t.loadFailed}</AlertDescription>
            </Alert>
          )}
          {signals.data?.length === 0 && <p className="text-sm text-muted-foreground">{t.empty}</p>}
          {shown && shown.length > 0 && (
            <SignalList
              signals={shown}
              initiatives={initiatives.data ?? []}
              kindLabel={kindLabel}
              selectedId={selectedSignalId}
              highlightedIds={highlightedSignalIds}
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
            <CardContent>
              <InitiativeList
                selectedId={selectedInitiativeId}
                highlightedIds={highlightedInitiativeIds}
                onSelect={selectInitiative}
              />
            </CardContent>
            <CardFooter className="text-xs text-muted-foreground">{t.rankingNote}</CardFooter>
          </Card>
        </section>
      </div>

      <SignalBranches
        signal={selectedSignal ?? null}
        kindLabel={kindLabel}
        linkedTitles={(initiatives.data ?? [])
          .filter((initiative) => selectedSignal?.initiativeIds.includes(initiative.id))
          .map((initiative) => initiative.title)}
        onClose={() => setChosenSignalId(null)}
      />
    </div>
  );
}
