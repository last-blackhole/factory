import { useMessages } from "@/i18n/messages.ts";
import { decisionRoomMessages } from "./messages.ts";

// RICE's confidence (0 to 1) in three steps, as the meter on Beautiful UI's recommendation card.
const confidenceLevel = (confidence: number): 1 | 2 | 3 =>
  confidence >= 0.8 ? 3 : confidence >= 0.5 ? 2 : 1;

export function ConfidenceMeter({ confidence }: { confidence: number }) {
  const t = useMessages(decisionRoomMessages);
  const level = confidenceLevel(confidence);
  const label = [t.confidenceLow, t.confidenceMedium, t.confidenceHigh][level - 1];
  return (
    <span data-confidence={level} className="inline-flex items-center gap-1.5 text-xs">
      <span aria-hidden className="flex items-end gap-0.5">
        {[1, 2, 3].map((bar) => (
          <span
            key={bar}
            className={
              bar <= level ? "h-2.5 w-1 rounded-full bg-success" : "h-2.5 w-1 rounded-full bg-muted"
            }
          />
        ))}
      </span>
      <span className="text-muted-foreground">{label}</span>
    </span>
  );
}
