import { cn } from "cn";
import { KindDot } from "@/components/KindDot.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card.tsx";
import type { InitiativeSummary, Signal } from "@/generated/api.ts";
import { useLocale } from "@/i18n/locale.ts";
import { formatDate, useMessages } from "@/i18n/messages.ts";
import { signalsMessages } from "./messages.ts";

type Props = {
  signals: Signal[];
  initiatives: InitiativeSummary[];
  kindLabel: Record<Signal["kind"], string>;
  selectedId: string | null;
  highlightedIds: ReadonlySet<string>;
  // The voice the replay fed in last.
  freshId?: string | undefined;
  onSelect: (id: string) => void;
};

// One card per voice: the kind and the source on the first line, the quote, then the initiatives
// it is evidence for.
export function SignalList({
  signals,
  initiatives,
  kindLabel,
  selectedId,
  highlightedIds,
  freshId,
  onSelect,
}: Props) {
  const t = useMessages(signalsMessages);
  const [locale] = useLocale();
  const titleOf = new Map(initiatives.map((initiative) => [initiative.id, initiative.title]));

  return (
    <ul className="flex flex-col gap-3">
      {signals.map((signal) => {
        const active = signal.id === selectedId || highlightedIds.has(signal.id);
        const linkedTitles = signal.initiativeIds.flatMap((id) => titleOf.get(id) ?? []);
        return (
          <li key={signal.id} data-signal-id={signal.id} data-active={active}>
            <Card
              size="sm"
              className={cn(
                signal.id === freshId && "ring-2 ring-brand",
                active && "ring-2 ring-ring",
              )}
            >
              <CardHeader>
                <CardDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2">
                    <span className="flex items-center gap-1.5 font-medium text-foreground">
                      <KindDot kind={signal.kind} />
                      {kindLabel[signal.kind]}
                    </span>
                    {signal.id === freshId && <Badge variant="info">{t.justIn}</Badge>}
                  </span>
                  <span className="font-mono text-[0.7rem]">
                    {signal.source.location} › {signal.source.position} ·{" "}
                    {formatDate(signal.source.fetchedAt, locale)}
                  </span>
                </CardDescription>
              </CardHeader>
              <CardContent>
                <h3>
                  <Button
                    variant="link"
                    aria-pressed={signal.id === selectedId}
                    onClick={() => onSelect(signal.id)}
                    className="h-auto justify-start p-0 text-left whitespace-pre-line"
                  >
                    {signal.quote}
                  </Button>
                </h3>
              </CardContent>
              <CardFooter className="flex-wrap gap-1.5 border-t-0 bg-transparent pt-0 text-xs">
                {linkedTitles.length === 0 ? (
                  <span className="text-muted-foreground">{t.noInitiative}</span>
                ) : (
                  <>
                    <span className="sr-only">{t.leadsTo}: </span>
                    {linkedTitles.map((title) => (
                      <Badge key={title} variant="chip">
                        → {title}
                      </Badge>
                    ))}
                  </>
                )}
              </CardFooter>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
