import { PageHead } from "@/components/PageHead.tsx";
import { useMessages } from "@/i18n/messages.ts";
import { worldOntologyMessages } from "./world-ontology-messages.ts";

export function WorldOntologyPage() {
  const t = useMessages(worldOntologyMessages);
  return (
    <div className="flex flex-col gap-4">
      <PageHead title={t.title} lead={t.lead} />
      <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
        {t.empty}
      </p>
    </div>
  );
}
