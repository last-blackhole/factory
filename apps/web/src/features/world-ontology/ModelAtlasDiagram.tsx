import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { Maximize2, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Label } from "@/components/ui/label.tsx";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group.tsx";
import { useMessages } from "@/i18n/messages.ts";
import { type Box, type Detail, layoutOntology, type Point } from "../org-ontology/layout.ts";
import { OntologyCanvas } from "../org-ontology/OntologyCanvas.tsx";
import type { OntologyData } from "../org-ontology/ontology-data.ts";
import { useDiagramView } from "../org-ontology/useDiagramView.ts";
import { worldOntologyMessages } from "./world-ontology-messages.ts";

export function ModelAtlasDiagram({
  data,
  selectedId,
  onSelect,
}: {
  data: OntologyData;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const t = useMessages(worldOntologyMessages);
  const [detail, setDetail] = useState<Detail>("full");
  const [showLabels, setShowLabels] = useState(false);
  const [moved, setMoved] = useState<ReadonlyMap<string, Point>>(new Map());
  const boxes = useMemo(() => {
    const layout = layoutOntology(data.objects, data.relations, detail);
    const placed = new Map<string, Box>();
    for (const [id, box] of layout) placed.set(id, { ...box, ...moved.get(id) });
    return placed;
  }, [data, detail, moved]);
  const diagram = useDiagramView(boxes);
  const revealSelection = useEffectEvent((id: string) => diagram.reveal(id));
  useEffect(() => {
    if (selectedId !== null) revealSelection(selectedId);
  }, [selectedId]);

  return (
    <section aria-label={t.diagram} className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          aria-label={t.detail}
          variant="outline"
          size="sm"
          spacing={0}
          value={[detail]}
          onValueChange={([next]) => {
            if (next === "simple" || next === "full") setDetail(next);
          }}
        >
          <ToggleGroupItem value="simple">{t.simple}</ToggleGroupItem>
          <ToggleGroupItem value="full">{t.full}</ToggleGroupItem>
        </ToggleGroup>
        <Label className="min-h-8 text-xs font-normal">
          <Checkbox checked={showLabels} onCheckedChange={setShowLabels} />
          {t.relations}
        </Label>
      </div>
      <div className="h-[26rem] min-h-80 overflow-hidden rounded-xl border bg-card">
        <OntologyCanvas
          svgRef={diagram.attach}
          label={t.diagram}
          view={diagram.view}
          objects={data.objects}
          groupIds={data.groups.map((group) => group.id)}
          relations={data.relations}
          boxes={boxes}
          detail={detail}
          actorFilter="all"
          showAllLabels={showLabels}
          selectedId={selectedId}
          matches={new Set<string>()}
          onSelect={onSelect}
          onFocusNode={diagram.reveal}
          onMoveNode={(id, point) => setMoved((previous) => new Map(previous).set(id, point))}
          onPan={diagram.setView}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{t.hint}</span>
        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t.zoomOut}
            onClick={() => diagram.zoomBy(1 / 1.2)}
          >
            <Minus />
          </Button>
          <output className="w-10 text-center tabular-nums">
            {Math.round(diagram.view.k * 100)}%
          </output>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t.zoomIn}
            onClick={() => diagram.zoomBy(1.2)}
          >
            <Plus />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={t.fitAll} onClick={diagram.fitAll}>
            <Maximize2 />
          </Button>
        </div>
      </div>
    </section>
  );
}
