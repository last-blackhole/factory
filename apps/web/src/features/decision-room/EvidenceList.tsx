import { Link2 } from "lucide-react";
import { KindDot } from "@/components/KindDot.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import type { Signal } from "@/generated/api.ts";
import { useLocale } from "@/i18n/locale.ts";
import { formatDate, useMessages } from "@/i18n/messages.ts";
import { decisionRoomMessages } from "./messages.ts";

// The voices linked to the initiative, quoted as they came, with where they came from.
export function EvidenceList({ evidence }: { evidence: Signal[] }) {
  const t = useMessages(decisionRoomMessages);
  const [locale] = useLocale();
  const kindLabel = {
    deal: t.kindDeal,
    interview: t.kindInterview,
    inquiry: t.kindInquiry,
    usage: t.kindUsage,
    competitor: t.kindCompetitor,
    survey: t.kindSurvey,
  };

  if (evidence.length === 0) {
    return <p className="text-sm text-muted-foreground">{t.noEvidence}</p>;
  }

  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {evidence.map((signal) => (
        <li
          key={signal.id}
          data-signal-id={signal.id}
          className="flex flex-col overflow-hidden rounded-xl bg-card shadow-float-sm ring-1 ring-foreground/[0.07]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-foreground/[0.06] px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 font-medium">
              <KindDot kind={signal.kind} />
              {kindLabel[signal.kind]}
            </span>
            <span className="text-muted-foreground tabular-nums">
              {formatDate(signal.source.fetchedAt, locale)}
            </span>
          </div>
          <div className="flex flex-1 flex-col items-start gap-2 px-3 py-2.5">
            <p className="whitespace-pre-line">{signal.quote}</p>
            <Badge variant="chip" className="mt-auto max-w-full font-mono font-normal">
              <Link2 aria-hidden />
              <span className="truncate">
                {signal.source.location} › {signal.source.position}
              </span>
            </Badge>
          </div>
        </li>
      ))}
    </ul>
  );
}
