import type { Gate } from "@kfc/shared";
import { Check, X } from "lucide-react";
import { Badge } from "@/components/ui/badge.tsx";
import { useMessages } from "@/i18n/messages.ts";
import { decisionRoomMessages } from "./messages.ts";

const gateKeys = ["userStory", "alignment", "reuse", "evidence"] as const;

// The names of the checks, in the language on screen.
export function useGateLabels(): Record<keyof Gate, string> {
  const t = useMessages(decisionRoomMessages);
  return {
    userStory: t.gateUserStory,
    alignment: t.gateAlignment,
    reuse: t.gateReuse,
    evidence: t.gateEvidence,
  };
}

// The names of the checks that are not in place, as one text.
export function missingGateNames(gate: Gate, labels: Record<keyof Gate, string>): string {
  return gateKeys
    .filter((key) => !gate[key])
    .map((key) => labels[key])
    .join(", ");
}

// Shows the Gate as the API returned it. Each check says so in words, not only by its mark.
export function GateChecklist({ gate }: { gate: Gate }) {
  const t = useMessages(decisionRoomMessages);
  const labels = useGateLabels();
  return (
    <ul className="divide-y">
      {gateKeys.map((key) => (
        <li
          key={key}
          data-gate={key}
          data-passed={gate[key]}
          className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
        >
          {gate[key] ? (
            <Check aria-hidden className="size-4 text-brand" />
          ) : (
            <X aria-hidden className="size-4 text-destructive" />
          )}
          <span className="font-medium">{labels[key]}</span>
          <Badge variant={gate[key] ? "secondary" : "destructive"}>
            {gate[key] ? t.gateOk : t.gateMissing}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
