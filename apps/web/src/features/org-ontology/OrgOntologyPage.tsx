import { Maximize2 } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHead } from "@/components/PageHead.tsx";
import { Button } from "@/components/ui/button.tsx";
import { useMessages } from "@/i18n/messages.ts";
import { type Box, type Detail, layoutOntology, type Point } from "./layout.ts";
import { ObjectSidebar } from "./ObjectSidebar.tsx";
import { OntologyCanvas } from "./OntologyCanvas.tsx";
import { OntologyFooter, OntologyToolbar } from "./OntologyControls.tsx";
import { type Actor, type OntologyData, SAMPLE_ONTOLOGY } from "./ontology-data.ts";
import {
  type ActorFilter,
  searchObjects,
  selectionOf,
  stepMatch,
  visibleGraph,
  withRelated,
} from "./ontology-view.ts";
import { orgOntologyMessages } from "./org-ontology-messages.ts";
import { useDiagramView } from "./useDiagramView.ts";

const ZOOM_STEP = 1.2;

// The objects and relations of the ontology, as a diagram that flows left to right.
export function OrgOntologyPage({ data = SAMPLE_ONTOLOGY }: { data?: OntologyData }) {
  const t = useMessages(orgOntologyMessages);
  const actorLabel: Record<Actor, string> = {
    user: t.actorUser,
    admin: t.actorAdmin,
    auto: t.actorAuto,
  };

  const [checked, setChecked] = useState<Set<string>>(() => new Set(data.objects.map((o) => o.id)));
  const [actorFilter, setActorFilter] = useState<ActorFilter>("all");
  const [detail, setDetail] = useState<Detail>("standard");
  const [showAllLabels, setShowAllLabels] = useState(false);
  const [query, setQuery] = useState("");
  const [chosenId, setChosenId] = useState<string | null>(null);
  // Where the user dragged objects to. They stay there when the layout changes.
  const [moved, setMoved] = useState<ReadonlyMap<string, Point>>(new Map());

  const { objects, relations } = useMemo(() => visibleGraph(data, checked), [data, checked]);
  const layout = useMemo(
    () => layoutOntology(objects, relations, detail),
    [objects, relations, detail],
  );
  const boxes = useMemo(() => {
    const placed = new Map<string, Box>();
    for (const [id, box] of layout) placed.set(id, { ...box, ...moved.get(id) });
    return placed;
  }, [layout, moved]);
  const matches = useMemo(() => searchObjects(objects, query), [objects, query]);
  const { selectedId, current } = selectionOf(chosenId, checked, matches);
  const diagram = useDiagramView(boxes);
  const focusObject = (id: string) => {
    setChosenId(id);
    diagram.center(id);
  };
  const step = (by: 1 | -1) => {
    const id = matches[stepMatch(matches.length, current, by)];
    if (id !== undefined) focusObject(id);
  };

  return (
    <div className="flex h-[calc(100svh-6rem)] min-h-[32rem] flex-col gap-4 md:h-[calc(100svh-7.5rem)]">
      <PageHead
        title={t.title}
        lead={t.lead}
        actions={
          <Button variant="outline" size="sm" onClick={diagram.fitAll}>
            <Maximize2 data-icon="inline-start" />
            {t.fitAll}
          </Button>
        }
      />
      <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-[15rem_minmax(0,1fr)]">
        <ObjectSidebar
          data={data}
          checked={checked}
          selectedId={selectedId}
          onCheckedChange={setChecked}
          onAddRelated={() => setChecked(withRelated(data, checked))}
          onFocus={focusObject}
        />
        <section aria-label={t.diagram} className="flex min-h-0 flex-col gap-2">
          <OntologyToolbar
            actorFilter={actorFilter}
            onActorFilterChange={setActorFilter}
            detail={detail}
            onDetailChange={setDetail}
            showAllLabels={showAllLabels}
            onShowAllLabelsChange={setShowAllLabels}
            query={query}
            onQueryChange={setQuery}
            current={current}
            matchCount={matches.length}
            onStep={step}
          />
          <div className="min-h-0 flex-1 overflow-hidden rounded-xl border bg-card">
            <OntologyCanvas
              svgRef={diagram.attach}
              label={t.diagram}
              view={diagram.view}
              objects={objects}
              groupIds={data.groups.map((g) => g.id)}
              relations={relations}
              boxes={boxes}
              detail={detail}
              actorLabel={actorLabel}
              actorFilter={actorFilter}
              showAllLabels={showAllLabels}
              selectedId={selectedId}
              matches={new Set(matches)}
              onSelect={setChosenId}
              onFocusNode={diagram.reveal}
              onMoveNode={(id, to) => setMoved((m) => new Map(m).set(id, to))}
              onPan={diagram.setView}
            />
          </div>
          <OntologyFooter
            actorLabel={actorLabel}
            zoom={diagram.view.k}
            onZoomOut={() => diagram.zoomBy(1 / ZOOM_STEP)}
            onZoomIn={() => diagram.zoomBy(ZOOM_STEP)}
          />
        </section>
      </div>
    </div>
  );
}
