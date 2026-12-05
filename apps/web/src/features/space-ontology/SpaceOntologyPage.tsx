import { cn } from "cn";
import { ChevronDown, ChevronUp, Maximize2, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { PageHead } from "@/components/PageHead.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group.tsx";
import { useMessages } from "@/i18n/messages.ts";
import { type Box, boundsOf, type Detail, layoutOntology, type Point } from "./layout.ts";
import { actorBg, ObjectSidebar } from "./ObjectSidebar.tsx";
import { OntologyCanvas } from "./OntologyCanvas.tsx";
import { type Actor, type OntologyData, SAMPLE_ONTOLOGY } from "./ontology-data.ts";
import { type ActorFilter, searchObjects, visibleGraph, withRelated } from "./ontology-view.ts";
import { spaceOntologyMessages } from "./space-ontology-messages.ts";
import { centerOn, fitView, type View, zoomAround } from "./viewport.ts";

const ZOOM_STEP = 1.2;
const actors: Actor[] = ["user", "admin", "auto"];
const actorFilters: ActorFilter[] = ["all", "user", "admin"];
const details: Detail[] = ["simple", "standard", "full"];

// The objects and relations of the ontology, as a diagram that flows left to right.
export function SpaceOntologyPage({ data = SAMPLE_ONTOLOGY }: { data?: OntologyData }) {
  const t = useMessages(spaceOntologyMessages);
  const actorLabel: Record<Actor, string> = {
    user: t.actorUser,
    admin: t.actorAdmin,
    auto: t.actorAuto,
  };
  const roleLabel: Record<ActorFilter, string> = {
    all: t.roleAll,
    user: t.actorUser,
    admin: t.actorAdmin,
  };
  const detailLabel: Record<Detail, string> = {
    simple: t.detailSimple,
    standard: t.detailStandard,
    full: t.detailFull,
  };

  const [checked, setChecked] = useState<Set<string>>(() => new Set(data.objects.map((o) => o.id)));
  const [actorFilter, setActorFilter] = useState<ActorFilter>("all");
  const [detail, setDetail] = useState<Detail>("standard");
  const [showAllLabels, setShowAllLabels] = useState(false);
  const [query, setQuery] = useState("");
  const [chosenId, setChosenId] = useState<string | null>(null);
  // Where the user dragged objects to. They stay there when the layout changes.
  const [moved, setMoved] = useState<ReadonlyMap<string, Point>>(new Map());
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const svgRef = useRef<SVGSVGElement | null>(null);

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
  // A hidden object can't stay selected.
  const selectedId = chosenId !== null && checked.has(chosenId) ? chosenId : null;
  // Where the selection is among the matches: -1 when it is not one of them.
  const current = selectedId === null ? -1 : matches.indexOf(selectedId);

  const size = () => {
    const rect = svgRef.current?.getBoundingClientRect();
    return rect && rect.width > 0 ? { width: rect.width, height: rect.height } : null;
  };
  const fitAll = () => {
    const s = size();
    const bounds = boundsOf(boxes.values());
    if (s && bounds) setView(fitView(bounds, s));
  };
  const focusObject = (id: string) => {
    setChosenId(id);
    const s = size();
    const box = boxes.get(id);
    if (s && box) setView((v) => centerOn(v, { x: box.x + box.w / 2, y: box.y + box.h / 2 }, s));
  };
  const zoomBy = (factor: number) => {
    const s = size();
    setView((v) => zoomAround(v, factor, s ? { x: s.width / 2, y: s.height / 2 } : { x: 0, y: 0 }));
  };
  // Brings an object into view when it is not already fully on screen. Keeps the selection.
  const revealObject = (id: string) => {
    const s = size();
    const box = boxes.get(id);
    if (!s || !box) return;
    setView((v) => {
      const left = v.x + box.x * v.k;
      const top = v.y + box.y * v.k;
      const inside =
        left >= 0 && top >= 0 && left + box.w * v.k <= s.width && top + box.h * v.k <= s.height;
      return inside ? v : centerOn(v, { x: box.x + box.w / 2, y: box.y + box.h / 2 }, s);
    });
  };
  const step = (by: 1 | -1) => {
    if (matches.length === 0) return;
    const next =
      current === -1
        ? by === 1
          ? 0
          : matches.length - 1
        : (current + by + matches.length) % matches.length;
    const id = matches[next];
    if (id !== undefined) focusObject(id);
  };

  // Fit the diagram once, as soon as the canvas is on the page and has a size.
  const fitted = useRef(false);
  const attachSvg = (svg: SVGSVGElement | null) => {
    svgRef.current = svg;
    if (svg && !fitted.current) {
      fitted.current = true;
      fitAll();
    }
  };

  // Ctrl/⌘ + scroll (and a trackpad pinch) zooms. React listens to wheel passively, so it can't stop
  // the browser from zooming the page: listen directly.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const at = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      setView((v) => zoomAround(v, Math.exp(-e.deltaY * 0.002), at));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  return (
    <div className="flex h-[calc(100svh-6rem)] min-h-[32rem] flex-col gap-4 md:h-[calc(100svh-7.5rem)]">
      <PageHead
        title={t.title}
        lead={t.lead}
        actions={
          <Button variant="outline" size="sm" onClick={fitAll}>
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
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <ToggleGroup
              aria-label={t.role}
              variant="outline"
              size="sm"
              spacing={0}
              value={[actorFilter]}
              onValueChange={([next]) => {
                const found = actorFilters.find((a) => a === next);
                if (found) setActorFilter(found);
              }}
            >
              {actorFilters.map((a) => (
                <ToggleGroupItem key={a} value={a}>
                  {roleLabel[a]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <ToggleGroup
              aria-label={t.detail}
              variant="outline"
              size="sm"
              spacing={0}
              value={[detail]}
              onValueChange={([next]) => {
                const found = details.find((d) => d === next);
                if (found) setDetail(found);
              }}
            >
              {details.map((d) => (
                <ToggleGroupItem key={d} value={d}>
                  {detailLabel[d]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <Label className="font-normal">
              <Checkbox checked={showAllLabels} onCheckedChange={setShowAllLabels} />
              {t.showAllLabels}
            </Label>
            <div className="flex items-center gap-1 sm:ml-auto">
              <Input
                type="search"
                aria-label={t.search}
                placeholder={t.search}
                className="h-7 w-64"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") step(e.shiftKey ? -1 : 1);
                }}
              />
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={t.previous}
                onClick={() => step(-1)}
              >
                <ChevronUp />
              </Button>
              <Button variant="outline" size="icon-sm" aria-label={t.next} onClick={() => step(1)}>
                <ChevronDown />
              </Button>
              {query.trim() !== "" && (
                <span
                  aria-live="polite"
                  data-testid="match-count"
                  className="w-14 text-xs text-muted-foreground tabular-nums"
                >
                  {matches.length === 0 ? t.noMatch : t.matchCount(current + 1, matches.length)}
                </span>
              )}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden rounded-xl border bg-card">
            <OntologyCanvas
              svgRef={attachSvg}
              label={t.diagram}
              view={view}
              objects={objects}
              relations={relations}
              boxes={boxes}
              detail={detail}
              actorLabel={actorLabel}
              actorFilter={actorFilter}
              showAllLabels={showAllLabels}
              selectedId={selectedId}
              matches={new Set(matches)}
              onSelect={setChosenId}
              onFocusNode={revealObject}
              onMoveNode={(id, to) => setMoved((m) => new Map(m).set(id, to))}
              onPan={setView}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <span>{t.hint}</span>
            <ul aria-label={t.role} className="flex items-center gap-3">
              {actors.map((a) => (
                <li key={a} className="flex items-center gap-1.5">
                  <span aria-hidden className={cn("size-2.5 rounded-sm", actorBg[a])} />
                  {actorLabel[a]}
                </li>
              ))}
            </ul>
            <div className="ml-auto flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={t.zoomOut}
                onClick={() => zoomBy(1 / ZOOM_STEP)}
              >
                <Minus />
              </Button>
              <output className="w-10 text-center tabular-nums">{Math.round(view.k * 100)}%</output>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={t.zoomIn}
                onClick={() => zoomBy(ZOOM_STEP)}
              >
                <Plus />
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
