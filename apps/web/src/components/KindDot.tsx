import type { Signal } from "@/generated/api.ts";

// One colour per kind of voice, the same on every screen.
const kindColor: Record<Signal["kind"], string> = {
  deal: "var(--entity-1)",
  interview: "var(--entity-4)",
  inquiry: "var(--entity-5)",
  usage: "var(--entity-3)",
  competitor: "var(--entity-2)",
  survey: "var(--entity-6)",
};

// Decorative: the kind is always written next to it.
export function KindDot({ kind }: { kind: Signal["kind"] }) {
  return (
    <span
      aria-hidden
      className="inline-block size-1.5 shrink-0 rounded-full"
      style={{ backgroundColor: kindColor[kind] }}
    />
  );
}
