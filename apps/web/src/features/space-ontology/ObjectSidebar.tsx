import { cn } from "cn";
import { Button } from "@/components/ui/button.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { useMessages } from "@/i18n/messages.ts";
import type { Actor, OntologyData } from "./ontology-data.ts";
import { spaceOntologyMessages } from "./space-ontology-messages.ts";

export const actorBg: Record<Actor, string> = {
  user: "bg-actor-user",
  admin: "bg-actor-admin",
  auto: "bg-actor-auto",
};

type Props = {
  data: OntologyData;
  checked: ReadonlySet<string>;
  selectedId: string | null;
  onCheckedChange: (next: Set<string>) => void;
  onAddRelated: () => void;
  onFocus: (id: string) => void;
};

// Every object, by group: check it to show it in the diagram, click its name to go to it.
export function ObjectSidebar({
  data,
  checked,
  selectedId,
  onCheckedChange,
  onAddRelated,
  onFocus,
}: Props) {
  const t = useMessages(spaceOntologyMessages);
  const toggle = (id: string, on: boolean) => {
    const next = new Set(checked);
    if (on) next.add(id);
    else next.delete(id);
    onCheckedChange(next);
  };
  return (
    <aside
      aria-labelledby="ontology-objects"
      className="flex min-h-0 flex-col gap-3 rounded-xl border bg-card p-3"
    >
      <h2 id="ontology-objects" className="flex items-baseline gap-2 text-sm font-medium">
        {t.objectsHeading}
        <span className="text-xs text-muted-foreground tabular-nums">
          {t.objectCount(checked.size, data.objects.length)}
        </span>
      </h2>
      <div className="flex flex-wrap gap-1">
        <Button
          variant="outline"
          size="xs"
          onClick={() => onCheckedChange(new Set(data.objects.map((o) => o.id)))}
        >
          {t.checkAll}
        </Button>
        <Button variant="outline" size="xs" onClick={() => onCheckedChange(new Set())}>
          {t.checkNone}
        </Button>
        <Button variant="outline" size="xs" onClick={onAddRelated}>
          {t.addRelated}
        </Button>
      </div>
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
        {data.groups.map((group) => (
          <section key={group.id} aria-label={group.name} className="mb-3">
            <h3 className="mb-1 text-xs text-muted-foreground">{group.name}</h3>
            <ul className="flex flex-col">
              {data.objects
                .filter((o) => o.group === group.id)
                .map((o) => (
                  <li key={o.id} className="flex items-center gap-2">
                    <Checkbox
                      aria-label={o.name}
                      checked={checked.has(o.id)}
                      onCheckedChange={(on) => toggle(o.id, on)}
                    />
                    <span
                      aria-hidden
                      className={cn("size-2 shrink-0 rounded-full", actorBg[o.actor])}
                    />
                    <Button
                      variant="ghost"
                      size="xs"
                      className={cn(
                        "min-w-0 flex-1 justify-start font-normal",
                        o.id === selectedId && "bg-muted",
                      )}
                      disabled={!checked.has(o.id)}
                      onClick={() => onFocus(o.id)}
                    >
                      <span className="truncate">{o.name}</span>
                    </Button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </aside>
  );
}
