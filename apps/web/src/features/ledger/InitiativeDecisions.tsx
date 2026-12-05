import { formatScore } from "@kfc/shared";
import { useQueries } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card.tsx";
import { Separator } from "@/components/ui/separator.tsx";
import { selectInitiative } from "@/components/selectInitiative.ts";
import { getGetInitiativeQueryOptions } from "@/generated/api.ts";
import { useInitiatives } from "@/components/useInitiatives.ts";
import { useLocale } from "@/i18n/locale.ts";
import { formatDate, useMessages } from "@/i18n/messages.ts";
import { useApproachLabels } from "@/features/decision-room/CandidateComparison.tsx";
import { initiativeDecisionMessages } from "./initiative-decision-messages.ts";
import { Loader } from "@/components/Loader.tsx";

// The decisions made in the Decision room (LB-n), one card each: the current decision of each decided initiative,
// in the order the API lists the agreed initiatives (newest decision first).
export function InitiativeDecisions() {
  const t = useMessages(initiativeDecisionMessages);
  const [locale] = useLocale();
  const approach = useApproachLabels();
  const initiatives = useInitiatives();
  const decided = (initiatives.data ?? []).filter((initiative) => initiative.decisionId !== null);
  const details = useQueries({
    queries: decided.map((initiative) =>
      getGetInitiativeQueryOptions(
        initiative.id,
        { locale },
        { query: { select: selectInitiative } },
      ),
    ),
  });

  if (initiatives.isPending) return <Loader label={t.loading} />;
  if (initiatives.isError || details.some((detail) => detail.isError)) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{t.loadFailed}</AlertDescription>
      </Alert>
    );
  }

  const conclusionLabel = {
    build: t.conclusionBuild,
    reuse: t.conclusionReuse,
    merge: t.conclusionMerge,
    trial: t.conclusionTrial,
    dont_build: t.conclusionDontBuild,
  };
  const rows = details.flatMap((detail) => (detail.data?.decision ? [detail.data] : []));

  return (
    <section aria-label={t.heading}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.empty}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {rows.map(({ id, title, decision, candidates, evidence }) => {
            if (!decision) return null;
            const chosen = candidates.find((candidate) => candidate.id === decision.candidateId);
            return (
              <li key={decision.id} data-decision-id={decision.id}>
                <Card>
                  <CardHeader>
                    <CardDescription className="font-mono text-xs">
                      <span>{t.decisionId(decision.id)}</span>
                    </CardDescription>
                    <CardTitle className="text-xl">
                      <h2>{chosen ? approach[chosen.approach] : t.conclusionDontBuild}</h2>
                    </CardTitle>
                    <CardDescription>
                      <Link
                        to="/decision-room/$initiativeId"
                        params={{ initiativeId: id }}
                        className="text-foreground underline underline-offset-4"
                      >
                        {title}
                      </Link>
                      {chosen && ` · ${chosen.title}`}
                    </CardDescription>
                    <CardAction>
                      <Badge variant="success">{conclusionLabel[decision.conclusion]}</Badge>
                    </CardAction>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <p className="text-xs text-muted-foreground">
                      {[
                        t.evidence(evidence.length),
                        ...(chosen ? [`RICE ${formatScore(chosen.score)}`] : []),
                        t.withReason,
                      ].join(" · ")}
                    </p>
                    <Separator />
                    <p className="whitespace-pre-line">{decision.reason}</p>
                  </CardContent>
                  <CardFooter className="text-xs text-muted-foreground">
                    {t.decidedLine(decision.decidedBy, formatDate(decision.decidedAt, locale))}
                  </CardFooter>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
