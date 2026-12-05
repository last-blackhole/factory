import { PageHead } from "@/components/PageHead.tsx";
import { useMessages } from "@/i18n/messages.ts";
import { spaceOntologyMessages } from "./space-ontology-messages.ts";

// The objects and relations of the ontology. Only the page for now: nothing is stored yet.
export function SpaceOntologyPage() {
  const t = useMessages(spaceOntologyMessages);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHead title={t.title} lead={t.lead} />
      <p className="text-sm text-muted-foreground">{t.empty}</p>
    </div>
  );
}
