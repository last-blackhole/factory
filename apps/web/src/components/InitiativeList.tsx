import { formatScore } from "@kfc/shared";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Progress } from "@/components/ui/progress.tsx";
import { initiativeMessages } from "@/components/initiative-messages.ts";
import { useInitiatives } from "@/components/useInitiatives.ts";
import type { InitiativeSummary } from "@/generated/api.ts";
import { useMessages } from "@/i18n/messages.ts";

type Props = {
  // Marked as chosen (the `?initiative=` of the Signals screen).
  selectedId?: string | undefined;
  // Marked as linked to whatever is chosen on the other side.
  highlightedIds?: ReadonlySet<string>;
  // Without it the title is plain text.
  onSelect?: (id: string) => void;
};

const statusVariant = {
  proposed: "outline",
  in_review: "secondary",
  agreed: "default",
  re_review: "destructive",
} as const;

export function InitiativeList({ selectedId, highlightedIds, onSelect }: Props) {
  const t = useMessages(initiativeMessages);
  const { data, isError, isPending } = useInitiatives();

  if (isPending) return <p className="text-sm text-muted-foreground">{t.loading}</p>;
  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{t.loadFailed}</AlertDescription>
      </Alert>
    );
  }
  if (data.length === 0) return <p className="text-sm text-muted-foreground">{t.empty}</p>;

  const statusLabel = {
    proposed: t.statusProposed,
    in_review: t.statusInReview,
    agreed: t.statusAgreed,
    re_review: t.statusReReview,
  };

  // The API puts the open initiatives first, in RICE order, then the agreed ones. Keep that order.
  const open = data.filter((initiative) => initiative.status !== "agreed");
  const agreed = data.filter((initiative) => initiative.status === "agreed");

  // The bars compare the open initiatives with the best score among them.
  const topScore = Math.max(0, ...open.map((initiative) => initiative.score ?? 0));

  const renderItem = (initiative: InitiativeSummary, rank: number | null) => {
    const selected = initiative.id === selectedId;
    const linked = highlightedIds?.has(initiative.id) ?? false;
    const share = initiative.score === null || topScore === 0 ? 0 : initiative.score / topScore;
    return (
      <li
        key={initiative.id}
        data-initiative-id={initiative.id}
        data-linked={linked}
        data-active={selected || linked}
        className={cn("-mx-2 flex gap-2 rounded-lg p-2", (selected || linked) && "bg-accent")}
      >
        <span className="w-4 shrink-0 pt-0.5 text-xs text-muted-foreground tabular-nums">
          {rank}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-medium">
              {onSelect ? (
                <Button
                  variant="link"
                  aria-pressed={selected}
                  onClick={() => onSelect(initiative.id)}
                  className="h-auto justify-start p-0 text-left whitespace-normal"
                >
                  {initiative.title}
                </Button>
              ) : (
                initiative.title
              )}
            </h3>
            <span className="text-sm font-semibold tabular-nums">
              {initiative.score === null ? "–" : formatScore(initiative.score)}
            </span>
          </div>
          {/* Decorative: the score beside the title says the same. */}
          <Progress value={Math.round(share * 100)} aria-hidden />
          <p className="text-xs text-muted-foreground">{initiative.problem}</p>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
            <Badge variant={statusVariant[initiative.status]}>
              {statusLabel[initiative.status]}
            </Badge>
            <span>{t.evidence(initiative.evidenceCount)}</span>
            {initiative.decisionId && <span className="font-mono">{initiative.decisionId}</span>}
            {initiative.score === null && <span>{t.noScore}</span>}
            {linked && <Badge>{t.linked}</Badge>}
            <Link
              to="/decision-room/$initiativeId"
              params={{ initiativeId: initiative.id }}
              className="text-foreground underline underline-offset-4"
            >
              {t.openDecisionRoom}
            </Link>
          </p>
        </div>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <ol className="flex flex-col gap-3">
        {open.map((initiative, index) => renderItem(initiative, index + 1))}
      </ol>
      <section aria-labelledby="agreed-heading" className="flex flex-col gap-3">
        <h3 id="agreed-heading" className="text-sm font-medium text-muted-foreground">
          {t.agreedHeading}
        </h3>
        {agreed.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.noneAgreed}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {agreed.map((initiative) => renderItem(initiative, null))}
          </ul>
        )}
      </section>
    </div>
  );
}
