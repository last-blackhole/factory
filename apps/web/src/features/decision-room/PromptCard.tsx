import { ChevronDown, ChevronRight, ExternalLink } from "lucide-react";
import { type MouseEvent, useState } from "react";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLinkItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import type { InitiativeDecision } from "@/generated/api.ts";
import { useLocale } from "@/i18n/locale.ts";
import { formatDate, useMessages } from "@/i18n/messages.ts";
import { track } from "@/lib/track.ts";
import { desktopAppLink, desktopApps } from "./desktopApps.ts";
import { decisionRoomMessages } from "./messages.ts";

type Props = { decision: NonNullable<InitiativeDecision> };

// The current decision of an initiative and, for a decision to build, the stored prompt to hand
// to a coding agent. What was saved is shown as saved, in the language it was written in.
export function PromptCard({ decision }: Props) {
  const t = useMessages(decisionRoomMessages);
  const [locale] = useLocale();
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  // The prompt is long and is mostly copied rather than read, so it starts folded.
  const [promptOpen, setPromptOpen] = useState(false);
  const conclusionLabel = {
    build: t.conclusionBuild,
    reuse: t.conclusionReuse,
    merge: t.conclusionMerge,
    trial: t.conclusionTrial,
    dont_build: t.conclusionDontBuild,
  };

  const copyPrompt = async (prompt: string) => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopy("copied");
      track("prompt_copied");
      return true;
    } catch {
      setCopy("failed");
      return false;
    }
  };

  // A link that carries the prompt opens as any link does. One that cannot leaves the prompt to the
  // clipboard, so it waits for the copy and opens the app only once that has worked: otherwise the
  // app would come to the front with nothing to paste, hiding the notice that the copy failed.
  const openApp = async (
    event: MouseEvent<HTMLElement>,
    link: ReturnType<typeof desktopAppLink>,
    prompt: string,
  ) => {
    if (link.carriesPrompt) {
      void copyPrompt(prompt);
      return;
    }
    event.preventDefault();
    if (await copyPrompt(prompt)) window.open(link.url, "_self");
  };

  const prompt = decision.prompt;

  return (
    <Card data-decision-id={decision.id}>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-3">
          <span>{t.currentDecision(decision.id)}</span>
          <Badge variant="success">{conclusionLabel[decision.conclusion]}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="whitespace-pre-line">{decision.reason}</p>
        <p className="text-xs text-muted-foreground">
          {t.decidedLine(decision.decidedBy, formatDate(decision.decidedAt, locale))}
        </p>
        {decision.scheduledOn && decision.judgedOn && (
          <p className="text-xs text-muted-foreground">
            {t.scheduleLine(decision.scheduledOn, decision.judgedOn)}
          </p>
        )}
        {prompt === null ? (
          <p className="text-sm text-muted-foreground">{t.noPrompt}</p>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-medium">
                <Button
                  variant="ghost"
                  size="sm"
                  className="-ml-2.5 text-base"
                  aria-expanded={promptOpen}
                  aria-controls="decision-prompt"
                  onClick={() => setPromptOpen((open) => !open)}
                >
                  {promptOpen ? (
                    <ChevronDown aria-hidden className="size-4" />
                  ) : (
                    <ChevronRight aria-hidden className="size-4" />
                  )}
                  {t.prompt}
                </Button>
              </h3>
              <div className="flex flex-wrap items-center gap-3">
                {copy === "copied" && (
                  <Badge variant="success" role="status">
                    {t.copied}
                  </Badge>
                )}
                {copy === "failed" && (
                  <Badge variant="destructive" role="alert">
                    {t.copyFailed}
                  </Badge>
                )}
                {/* A split button: copying stays one click, and the arrow opens the apps. */}
                <div className="flex gap-px">
                  <Button
                    size="sm"
                    className="rounded-r-none"
                    onClick={() => void copyPrompt(prompt)}
                  >
                    {t.copy}
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={<Button size="sm" className="rounded-l-none" />}
                      aria-label={t.openInApp}
                    >
                      <ChevronDown aria-hidden className="size-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {desktopApps.map((app) => {
                        const link = desktopAppLink(app, prompt);
                        return (
                          <DropdownMenuLinkItem
                            key={app.name}
                            href={link.url}
                            onClick={(event) => void openApp(event, link, prompt)}
                          >
                            <svg aria-hidden viewBox="0 0 24 24" fill="currentColor">
                              <path d={app.iconPath} />
                            </svg>
                            {t.openIn(app.name)}
                            <ExternalLink
                              aria-hidden
                              className="ml-auto size-3.5 text-muted-foreground"
                            />
                          </DropdownMenuLinkItem>
                        );
                      })}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </div>
            <pre
              id="decision-prompt"
              hidden={!promptOpen}
              data-testid="prompt"
              className="overflow-auto rounded-xl border bg-muted/60 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap"
            >
              {prompt}
            </pre>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
