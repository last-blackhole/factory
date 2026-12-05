import type { Locale } from "@kfc/shared";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, GitPullRequest } from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import {
  type FactoryRunStatus,
  type InitiativeDetail,
  useLaunchFactoryRun,
} from "@/generated/api.ts";
import { ApiError } from "@/fetcher.ts";
import { useLocale } from "@/i18n/locale.ts";
import { useMessages } from "@/i18n/messages.ts";
import { decisionRoomMessages } from "./messages.ts";

type Props = { initiative: Pick<InitiativeDetail, "id" | "decision" | "runs"> };

type LaunchFailure = "factory_not_configured" | "fire_failed" | "run_in_progress" | "other";

const statusVariant = {
  running: "secondary",
  completed: "default",
  abandoned: "outline",
  no_response: "destructive",
} as const satisfies Record<FactoryRunStatus, string>;

// A run is shown to the minute, in the reader's own time zone.
const formatStartedAt = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale === "ja" ? "ja-JP" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));

const readLaunchFailure = (error: unknown): LaunchFailure => {
  const code =
    error instanceof ApiError && typeof error.body === "object" && error.body !== null
      ? (error.body as { error?: unknown }).error
      : undefined;
  switch (code) {
    case "factory_not_configured":
    case "fire_failed":
    case "run_in_progress":
      return code;
    default:
      return "other";
  }
};

// Starts a factory session for the current decision and shows what came back (ADR 0054). The page
// polls while a run is running, so a pull request reported through report_result appears here.
// Shown only for a decision with a prompt: a decision not to build has nothing to start.
export function FactoryRunCard({ initiative }: Props) {
  const { id: initiativeId, runs } = initiative;
  const t = useMessages(decisionRoomMessages);
  const [locale] = useLocale();
  const queryClient = useQueryClient();
  const launch = useLaunchFactoryRun();
  const [failure, setFailure] = useState<LaunchFailure | null>(null);
  const running = runs.some((run) => run.status === "running");

  const statusLabel: Record<FactoryRunStatus, string> = {
    running: t.runStatusRunning,
    completed: t.runStatusCompleted,
    abandoned: t.runStatusAbandoned,
    no_response: t.runStatusNoResponse,
  };
  const failureText: Record<LaunchFailure, string> = {
    factory_not_configured: t.launchFailedNotConfigured,
    fire_failed: t.launchFailedFire,
    run_in_progress: t.launchFailedInProgress,
    other: t.launchFailed,
  };

  const start = () => {
    setFailure(null);
    launch.mutate(
      { id: initiativeId },
      {
        onSuccess: () => queryClient.invalidateQueries(),
        onError: (error) => setFailure(readLaunchFailure(error)),
      },
    );
  };

  if (initiative.decision?.prompt == null) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.factoryHeading}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {running ? t.launchBlocked : t.factoryLead}
          </p>
          <Button size="sm" onClick={start} disabled={running || launch.isPending}>
            {launch.isPending ? t.launching : t.launch}
          </Button>
        </div>
        {failure && (
          <Alert variant="destructive">
            <AlertDescription>{failureText[failure]}</AlertDescription>
          </Alert>
        )}
        {runs.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.noRuns}</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-lg border" aria-label={t.factoryHeading}>
            {runs.map((run) => (
              <li key={run.sessionUrl} className="flex flex-col gap-2 p-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Badge variant={statusVariant[run.status]}>{statusLabel[run.status]}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {t.runStarted(formatStartedAt(run.startedAt, locale))}
                  </span>
                  <a
                    href={run.sessionUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto inline-flex items-center gap-1 text-sm underline underline-offset-4"
                  >
                    {t.openSession}
                    <ExternalLink aria-hidden className="size-3.5" />
                  </a>
                </div>
                {run.pullRequests.length === 0 ? (
                  run.status !== "running" && (
                    <p className="text-xs text-muted-foreground">{t.noPullRequests}</p>
                  )
                ) : (
                  <ul className="flex flex-col gap-1">
                    {run.pullRequests.map((url) => (
                      <li key={url}>
                        <a
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono text-sm underline underline-offset-4"
                        >
                          <GitPullRequest aria-hidden className="size-4" />
                          {url}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
