import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { selectInitiative } from "@/components/selectInitiative.ts";
import { initiativeMessages } from "@/components/initiative-messages.ts";
import { PageHead } from "@/components/PageHead.tsx";
import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { type getInitiativeResponse, useGetInitiative } from "@/generated/api.ts";
import { ApiError } from "@/fetcher.ts";
import { useLocale } from "@/i18n/locale.ts";
import { useMessages } from "@/i18n/messages.ts";
import { CandidateComparison } from "./CandidateComparison.tsx";
import { DecideForm } from "./DecideForm.tsx";
import { EvidenceList } from "./EvidenceList.tsx";
import { FactoryRunCard } from "./FactoryRunCard.tsx";
import { GateChecklist } from "./GateChecklist.tsx";
import { decisionRoomMessages } from "./messages.ts";
import { PromptCard } from "./PromptCard.tsx";
import { Loader } from "@/components/Loader.tsx";

const statusVariant = {
  proposed: "outline",
  in_review: "secondary",
  agreed: "default",
  re_review: "destructive",
} as const;

// While a factory run is running, its pull request may come back at any time.
const pollWhileRunning = (res: getInitiativeResponse | undefined) => {
  const runs = res && "initiative" in res.data ? res.data.initiative.runs : [];
  return runs.some((run) => run.status === "running") ? 10_000 : false;
};

// The Decision room for one initiative. It shows the scores, the order, the Gate and the prompt
// exactly as the API returns them.
export function DecisionRoomPage({ initiativeId }: { initiativeId: string }) {
  const t = useMessages(decisionRoomMessages);
  const labels = useMessages(initiativeMessages);
  const [locale] = useLocale();
  const { data, error, isError, isPending } = useGetInitiative(
    initiativeId,
    { locale },
    {
      query: {
        select: selectInitiative,
        refetchInterval: (query) => pollWhileRunning(query.state.data),
      },
    },
  );

  // The option cards and the form below pick the same thing.
  const [choice, setChoice] = useState<string | null>(null);

  // A decision that was just added comes into view.
  const decisionRef = useRef<HTMLDivElement>(null);
  const seenDecisionId = useRef<string | null | undefined>(undefined);
  const decisionId = data?.decision?.id ?? null;
  useEffect(() => {
    if (data === undefined) return;
    if (seenDecisionId.current !== undefined && seenDecisionId.current !== decisionId) {
      decisionRef.current?.scrollIntoView?.({ block: "start" });
    }
    seenDecisionId.current = decisionId;
  }, [data, decisionId]);

  const back = (
    <Link to="/decision-room" className="self-start text-sm underline underline-offset-4">
      {t.backToList}
    </Link>
  );

  if (isPending) return <Loader label={t.loading} />;
  if (isError) {
    if (error instanceof ApiError && error.status === 404) {
      return (
        <div className="flex flex-col gap-4">
          <p className="text-muted-foreground">{t.notFound}</p>
          {back}
        </div>
      );
    }
    return (
      <Alert variant="destructive">
        <AlertDescription>{t.loadFailed}</AlertDescription>
      </Alert>
    );
  }

  const statusLabel = {
    proposed: labels.statusProposed,
    in_review: labels.statusInReview,
    agreed: labels.statusAgreed,
    re_review: labels.statusReReview,
  };

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <PageHead
        title={data.title}
        aside={<Badge variant={statusVariant[data.status]}>{statusLabel[data.status]}</Badge>}
        lead={data.problem}
      />
      {back}

      {data.decision && (
        <div ref={decisionRef} className="scroll-mt-6">
          <PromptCard decision={data.decision} />
        </div>
      )}
      <FactoryRunCard initiative={data} />

      <Card>
        <CardHeader>
          <CardTitle>{t.evidenceHeading(data.evidence.length)}</CardTitle>
        </CardHeader>
        <CardContent>
          <EvidenceList evidence={data.evidence} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.comparisonHeading}</CardTitle>
        </CardHeader>
        <CardContent>
          <CandidateComparison
            baseline={data.baseline}
            candidates={data.candidates}
            chosenId={choice}
            onChoose={setChoice}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.gateHeading}</CardTitle>
        </CardHeader>
        <CardContent>
          <GateChecklist gate={data.gate} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.decideHeading}</CardTitle>
        </CardHeader>
        <CardContent>
          <DecideForm initiative={data} choice={choice} onChoice={setChoice} />
        </CardContent>
      </Card>
    </div>
  );
}
