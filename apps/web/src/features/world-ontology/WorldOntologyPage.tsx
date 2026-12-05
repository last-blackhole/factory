import { useMemo, useState } from "react";
import { MODEL_ATLAS } from "@kfc/shared/model-atlas";
import { PageHead } from "@/components/PageHead.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { useMessages } from "@/i18n/messages.ts";
import { searchAtlas } from "./atlas-view.ts";
import { ModelAtlasComparison } from "./ModelAtlasComparison.tsx";
import { ModelAtlasSidebar } from "./ModelAtlasSidebar.tsx";
import { worldOntologyMessages } from "./world-ontology-messages.ts";

export function WorldOntologyPage({ initialModelId }: { initialModelId?: string | undefined }) {
  const t = useMessages(worldOntologyMessages);
  const [query, setQuery] = useState("");
  const initialTopic =
    MODEL_ATLAS.find((item) => item.models.some((m) => m.id === initialModelId)) ?? MODEL_ATLAS[0];
  const [topicId, setTopicId] = useState(initialTopic?.id ?? "");
  const [modelId, setModelId] = useState(initialModelId ?? initialTopic?.models[0]?.id ?? "");
  const [objectId, setObjectId] = useState<string | null>(null);
  const results = useMemo(() => searchAtlas(MODEL_ATLAS, query), [query]);
  const topic = results.find((item) => item.id === topicId) ?? results[0];
  const model = topic?.models.find((item) => item.id === modelId) ?? topic?.models[0];
  const object = model?.objects.find((item) => `${model.id}/${item.id}` === objectId);
  const selectObject = (id: string | null) =>
    setObjectId(id === null ? null : `${model?.id}/${id}`);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHead title={t.title} aside={<Badge variant="outline">{t.atlas}</Badge>} lead={t.lead} />
      <div className="grid min-w-0 items-start gap-4 md:grid-cols-[15rem_minmax(0,1fr)]">
        <ModelAtlasSidebar
          results={results}
          query={query}
          onQueryChange={setQuery}
          topicId={topic?.id}
          model={model}
          objectId={object?.id}
          onTopicSelect={(next) => {
            setTopicId(next.id);
            setModelId(next.models[0].id);
            setObjectId(null);
          }}
          onObjectSelect={selectObject}
        />
        {topic && model ? (
          <ModelAtlasComparison
            topic={topic}
            model={model}
            object={object}
            onModelSelect={(id) => {
              setTopicId(topic.id);
              setModelId(id);
              setObjectId(null);
            }}
            onObjectSelect={selectObject}
          />
        ) : (
          <section className="flex min-h-80 flex-col items-center justify-center gap-4 rounded-xl border border-dashed p-8">
            <p className="text-sm text-muted-foreground">{t.empty}</p>
            <Button variant="outline" onClick={() => setQuery("")}>
              {t.clearSearch}
            </Button>
          </section>
        )}
      </div>
    </div>
  );
}
