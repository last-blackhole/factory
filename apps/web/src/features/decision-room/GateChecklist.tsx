import type { Gate } from "@kfc/shared";
import { CircleCheck, CircleX } from "lucide-react";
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
    <ul className="flex flex-col gap-2">
      {gateKeys.map((key) => (
        <li
          key={key}
          data-gate={key}
          data-passed={gate[key]}
          className="flex flex-wrap items-center gap-3 rounded-full bg-card py-2 pr-2.5 pl-3 shadow-float-sm ring-1 ring-foreground/[0.07]"
        >
          {gate[key] ? (
            <CircleCheck aria-hidden className="size-5 fill-success text-card" />
          ) : (
            <CircleX aria-hidden className="size-5 fill-destructive text-card" />
          )}
          <span className="font-medium">{labels[key]}</span>
          <Badge className="ml-auto" variant={gate[key] ? "success" : "destructive"}>
            {gate[key] ? t.gateOk : t.gateMissing}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
