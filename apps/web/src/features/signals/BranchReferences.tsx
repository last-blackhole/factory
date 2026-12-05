import { Link } from "@tanstack/react-router";
import { MODEL_ATLAS } from "@kfc/shared/model-atlas";
import { useLocale } from "@/i18n/locale.ts";
import { useMessages } from "@/i18n/messages.ts";
import { SAMPLE_ONTOLOGY } from "../org-ontology/ontology-data.ts";
import { branchMessages } from "./branchMessages.ts";
import type { Branch } from "./branches.ts";

const atlasModels = MODEL_ATLAS.flatMap((topic) => topic.models.map((model) => ({ topic, model })));

const chip =
  "rounded-md border px-1.5 py-1 text-xs hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-ring";

// Where a branch's model comes from: how other services model the same thing (World Ontology), and
// the tables Callwell already has (Org Ontology). Each one opens that page on it.
export function BranchReferences({ references }: Pick<Branch, "references">) {
  const t = useMessages(branchMessages);
  const [locale] = useLocale();
  const world = references.world.flatMap((id) => atlasModels.filter((m) => m.model.id === id));
  const org = references.org.flatMap((id) => SAMPLE_ONTOLOGY.objects.filter((o) => o.id === id));

  return (
    <section aria-label={t.references} className="flex flex-col gap-3 rounded-lg border p-3">
      <span className="font-mono text-xs text-muted-foreground uppercase">{t.references}</span>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">{t.worldOntology}</span>
        <ul className="flex flex-wrap gap-1.5">
          {world.map(({ topic, model }) => (
            <li key={model.id}>
              <Link
                to="/world-ontology"
                search={{ model: model.id }}
                className={chip}
                title={topic.title[locale]}
              >
                {model.service} · {model.objects.map((o) => o.name).join(", ")}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">{t.orgOntology}</span>
        <ul className="flex flex-wrap gap-1.5">
          {org.map((object) => (
            <li key={object.id}>
              <Link
                to="/org-ontology"
                search={{ object: object.id }}
                className={`${chip} font-mono`}
                title={object.name}
              >
                {object.sub}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
