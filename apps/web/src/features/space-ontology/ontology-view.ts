import type { Actor, OntologyData, OntologyObject, OntologyRelation } from "./ontology-data.ts";

export type ActorFilter = "all" | Exclude<Actor, "auto">;

// The objects that are checked, and the relations between two of them.
export function visibleGraph(data: OntologyData, checked: ReadonlySet<string>) {
  const objects = data.objects.filter((o) => checked.has(o.id));
  const relations = data.relations.filter((r) => checked.has(r.from) && checked.has(r.to));
  return { objects, relations };
}

// The checked objects, plus every object one relation away from them.
export function withRelated(data: OntologyData, checked: ReadonlySet<string>): Set<string> {
  const next = new Set(checked);
  for (const r of data.relations) {
    if (checked.has(r.from)) next.add(r.to);
    if (checked.has(r.to)) next.add(r.from);
  }
  return next;
}

// The object and the objects it is related to, and those relations.
export function neighborhood(relations: OntologyRelation[], id: string) {
  const objects = new Set([id]);
  const touching = new Set<OntologyRelation>();
  for (const r of relations) {
    if (r.from !== id && r.to !== id) continue;
    touching.add(r);
    objects.add(r.from);
    objects.add(r.to);
  }
  return { objects, relations: touching };
}

// The objects whose name, subtitle, or a field contains the query, ignoring case.
export function searchObjects(objects: OntologyObject[], query: string): string[] {
  const q = query.trim().toLowerCase();
  if (q === "") return [];
  return objects
    .filter((o) =>
      [o.name, o.sub, ...o.fields.map((f) => f.name)].some((t) => t.toLowerCase().includes(q)),
    )
    .map((o) => o.id);
}

export const isOutOfRole = (actor: Actor, filter: ActorFilter) =>
  filter !== "all" && actor !== filter;
