import { cn } from "cn";
import { Maximize2, Minimize2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet.tsx";
import type { Signal } from "@/generated/api.ts";
import { useMessages } from "@/i18n/messages.ts";
import { BranchPrototype } from "./BranchPrototype.tsx";
import { BranchReferences } from "./BranchReferences.tsx";
import { branchMessages } from "./branchMessages.ts";
import { type Branch, type BranchId, branches, firstBranch } from "./branches.ts";

type Props = {
  // The voice the branches grow from. Null closes the pane.
  signal: Signal | null;
  kindLabel: Record<Signal["kind"], string>;
  linkedTitles: string[];
  onClose: () => void;
};

// A voice grows into branches, one data model each. Choosing a branch shows a working prototype
// built from its model. The pane opens at the side and can take the whole screen.
export function SignalBranches({ signal, kindLabel, linkedTitles, onClose }: Props) {
  const t = useMessages(branchMessages);
  const [expanded, setExpanded] = useState(false);
  const [chosen, setChosen] = useState<BranchId>(firstBranch);
  const branch = branches.find((b) => b.id === chosen) ?? branches[0];

  return (
    <Sheet
      open={signal !== null}
      onOpenChange={(open) => {
        if (open) return;
        setChosen(firstBranch);
        onClose();
      }}
    >
      <SheetContent
        side="right"
        data-expanded={expanded}
        className={cn(
          "gap-0 data-[side=right]:w-full",
          expanded ? "data-[side=right]:sm:max-w-none" : "data-[side=right]:sm:max-w-2xl",
        )}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          className="absolute top-3 right-11"
          aria-label={expanded ? t.collapse : t.expand}
          aria-pressed={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <Minimize2 /> : <Maximize2 />}
        </Button>
        <SheetHeader className="border-b pr-20">
          <SheetTitle>{t.paneTitle}</SheetTitle>
          <SheetDescription>{t.paneMeta(branches.length)}</SheetDescription>
        </SheetHeader>

        {signal && (
          <div
            className={cn(
              "grid min-h-0 flex-1 gap-5 overflow-y-auto p-4",
              expanded && "lg:grid-cols-[17rem_22rem_minmax(0,1fr)]",
            )}
          >
            <section aria-label={t.signal} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2 rounded-lg border border-brand p-3 ring-1 ring-brand">
                <span className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                  {t.signal}
                  <Badge variant="outline">{kindLabel[signal.kind]}</Badge>
                </span>
                <p className="font-heading text-lg leading-snug whitespace-pre-line">
                  {signal.quote}
                </p>
                {linkedTitles.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {linkedTitles.map((title) => (
                      <Badge key={title} variant="secondary">
                        → {title}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              {expanded && (
                <div className="flex flex-col gap-2">
                  <span className="font-mono text-xs text-muted-foreground uppercase">
                    {t.history}
                  </span>
                  <ol className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                    {[t.historyProposed, t.historyStruck, t.historyBuilt].map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ol>
                </div>
              )}
              <p className="text-xs text-muted-foreground">{t.sampleNote}</p>
            </section>

            <section aria-label={t.branchesHeading}>
              <ol className="relative flex flex-col gap-3 border-l-2 border-border pl-4">
                {branches.map((b) => (
                  <li key={b.id} className="relative">
                    <span
                      aria-hidden
                      className={cn(
                        "absolute top-6 -left-4 h-0.5 w-4",
                        b.id === chosen ? "bg-brand" : "bg-border",
                      )}
                    />
                    <BranchCard
                      branch={b}
                      chosen={b.id === chosen}
                      onChoose={() => setChosen(b.id)}
                    />
                  </li>
                ))}
              </ol>
            </section>

            <section aria-label={t.prototypeOf(branch.letter)} className="flex flex-col gap-2">
              <span className="font-mono text-xs text-muted-foreground uppercase">
                {t.prototype} · {t.branch(branch.letter)}
              </span>
              {branch.struck && (
                <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {t.struckBanner}
                </p>
              )}
              <BranchPrototype key={branch.id} branch={branch.id} />
              <BranchReferences references={branch.references} />
            </section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function BranchCard({
  branch,
  chosen,
  onChoose,
}: {
  branch: Branch;
  chosen: boolean;
  onChoose: () => void;
}) {
  const t = useMessages(branchMessages);
  return (
    <Button
      variant="outline"
      aria-pressed={chosen}
      data-branch={branch.id}
      onClick={onChoose}
      className={cn(
        "relative h-auto w-full flex-col items-stretch gap-2 p-3 text-left font-normal whitespace-normal",
        chosen && "border-brand ring-1 ring-brand",
        branch.struck && "text-muted-foreground",
      )}
    >
      <span className="flex justify-between font-mono text-xs text-muted-foreground">
        <span>{t.branch(branch.letter)}</span>
        {branch.rice !== null && <span>{t.rice(branch.rice)}</span>}
      </span>
      <span
        className={cn(
          "font-heading text-lg leading-tight",
          branch.struck && "line-through decoration-destructive decoration-2",
        )}
      >
        {t.branchTitle(branch.id)}
      </span>
      <span className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
        {branch.model.map((part, i) =>
          "entity" in part ? (
            <span
              key={i}
              className={cn(
                "rounded-md border px-1.5 py-1",
                part.added && "border-brand bg-brand/10 text-brand",
              )}
            >
              {part.entity}
            </span>
          ) : (
            <span key={i} className="text-muted-foreground">
              {part.relation}
            </span>
          ),
        )}
      </span>
      <span>
        {branch.struck ? (
          <Badge variant="destructive">{t.struck}</Badge>
        ) : (
          <Badge variant="outline" className="border-brand text-brand">
            {t.uiReady}
          </Badge>
        )}
      </span>
    </Button>
  );
}
