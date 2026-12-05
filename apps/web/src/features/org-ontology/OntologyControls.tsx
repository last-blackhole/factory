import { cn } from "cn";
import { ChevronDown, ChevronUp, Maximize2, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group.tsx";
import { useMessages } from "@/i18n/messages.ts";
import type { Detail } from "./layout.ts";
import { actorBg } from "./ObjectSidebar.tsx";
import type { Actor } from "./ontology-data.ts";
import type { ActorFilter } from "./ontology-view.ts";
import { orgOntologyMessages } from "./org-ontology-messages.ts";

const actors: Actor[] = ["user", "admin", "auto"];
const actorFilters: ActorFilter[] = ["all", "user", "admin"];
const details: Detail[] = ["simple", "standard", "full"];

type ToolbarProps = {
  actorFilter: ActorFilter;
  onActorFilterChange: (next: ActorFilter) => void;
  detail: Detail;
  onDetailChange: (next: Detail) => void;
  showAllLabels: boolean;
  onShowAllLabelsChange: (next: boolean) => void;
  query: string;
  onQueryChange: (next: string) => void;
  // Where the selection is among the matches: -1 when it is not one of them.
  current: number;
  matchCount: number;
  onStep: (by: 1 | -1) => void;
};

// Above the diagram: the role, the detail level, the relation names, and the search.
export function OntologyToolbar(props: ToolbarProps) {
  const t = useMessages(orgOntologyMessages);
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
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Choice
        label={t.role}
        options={actorFilters}
        value={props.actorFilter}
        onChange={props.onActorFilterChange}
        text={roleLabel}
      />
      <Choice
        label={t.detail}
        options={details}
        value={props.detail}
        onChange={props.onDetailChange}
        text={detailLabel}
      />
      <Label className="font-normal">
        <Checkbox checked={props.showAllLabels} onCheckedChange={props.onShowAllLabelsChange} />
        {t.showAllLabels}
      </Label>
      <div className="flex items-center gap-1 sm:ml-auto">
        <Input
          type="search"
          aria-label={t.search}
          placeholder={t.search}
          className="h-7 w-64"
          value={props.query}
          onChange={(e) => props.onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") props.onStep(e.shiftKey ? -1 : 1);
          }}
        />
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={t.previous}
          onClick={() => props.onStep(-1)}
        >
          <ChevronUp />
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={t.next}
          onClick={() => props.onStep(1)}
        >
          <ChevronDown />
        </Button>
        {props.query.trim() !== "" && (
          <span
            aria-live="polite"
            data-testid="match-count"
            className="w-14 text-xs text-muted-foreground tabular-nums"
          >
            {props.matchCount === 0 ? t.noMatch : t.matchCount(props.current + 1, props.matchCount)}
          </span>
        )}
      </div>
    </div>
  );
}

// One of a few options, always one of them on.
function Choice<T extends string>(props: {
  label: string;
  options: T[];
  value: T;
  onChange: (next: T) => void;
  text: Record<T, string>;
}) {
  return (
    <ToggleGroup
      aria-label={props.label}
      variant="outline"
      size="sm"
      spacing={0}
      value={[props.value]}
      onValueChange={([next]) => {
        const found = props.options.find((o) => o === next);
        if (found) props.onChange(found);
      }}
    >
      {props.options.map((o) => (
        <ToggleGroupItem key={o} value={o}>
          {props.text[o]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

// Below the diagram: how to use it, the legend, the zoom, and fitting the whole diagram.
export function OntologyFooter(props: {
  actorLabel: Record<Actor, string>;
  zoom: number;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onFitAll: () => void;
}) {
  const t = useMessages(orgOntologyMessages);
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
      <span>{t.hint}</span>
      <ul aria-label={t.role} className="flex items-center gap-3">
        {actors.map((a) => (
          <li key={a} className="flex items-center gap-1.5">
            <span aria-hidden className={cn("size-2.5 rounded-sm", actorBg[a])} />
            {props.actorLabel[a]}
          </li>
        ))}
      </ul>
      <div className="ml-auto flex items-center gap-1">
        <Button variant="ghost" size="icon-xs" aria-label={t.zoomOut} onClick={props.onZoomOut}>
          <Minus />
        </Button>
        <output className="w-10 text-center tabular-nums">{Math.round(props.zoom * 100)}%</output>
        <Button variant="ghost" size="icon-xs" aria-label={t.zoomIn} onClick={props.onZoomIn}>
          <Plus />
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={t.fitAll}
          title={t.fitAll}
          onClick={props.onFitAll}
        >
          <Maximize2 />
        </Button>
      </div>
    </div>
  );
}
