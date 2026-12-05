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
  };

  if (evidence.length === 0) {
    return <p className="text-sm text-muted-foreground">{t.noEvidence}</p>;
  }

  return (
    <ul className="divide-y">
      {evidence.map((signal) => (
        <li
          key={signal.id}
          data-signal-id={signal.id}
          className="grid gap-x-6 gap-y-2 py-4 first:pt-0 last:pb-0 sm:grid-cols-[7rem_minmax(0,1fr)]"
        >
          <div className="flex items-center gap-2 text-xs text-muted-foreground sm:flex-col sm:items-start">
            <span>{formatDate(signal.source.fetchedAt, locale)}</span>
            <Badge variant="secondary">{kindLabel[signal.kind]}</Badge>
          </div>
          <div className="flex flex-col gap-1">
            <p className="whitespace-pre-line">{signal.quote}</p>
            <p className="text-xs text-muted-foreground">
              {signal.source.location} › {signal.source.position}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
