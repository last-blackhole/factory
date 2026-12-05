import { useMemo } from "react";
import type { AtlasModel, AtlasObject, AtlasTopic } from "@kfc/shared/model-atlas";
import { cn } from "cn";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { useLocale } from "@/i18n/locale.ts";
import { useMessages } from "@/i18n/messages.ts";
import { atlasOntology } from "./atlas-view.ts";
import { ModelAtlasDetails } from "./ModelAtlasDetails.tsx";
import { ModelAtlasDiagram } from "./ModelAtlasDiagram.tsx";
import { ServiceLogo } from "./ServiceLogo.tsx";
import { worldOntologyMessages } from "./world-ontology-messages.ts";

export function ModelAtlasComparison({
  topic,
  model,
  object,
  onModelSelect,
  onObjectSelect,
}: {
  topic: AtlasTopic;
  model: AtlasModel;
  object: AtlasObject | undefined;
  onModelSelect: (id: string) => void;
  onObjectSelect: (id: string | null) => void;
}) {
  const t = useMessages(worldOntologyMessages);
  const [locale] = useLocale();
  const data = useMemo(() => atlasOntology(model, locale), [model, locale]);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <header>
        <h2 className="text-lg font-medium">{topic.title[locale]}</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {topic.summary[locale]}
        </p>
      </header>
      <div role="group" aria-label={t.compare} className="grid gap-2 lg:grid-cols-3">
        {topic.models.map((item) => (
          <Button
            key={item.id}
            variant="outline"
            aria-label={item.service}
            aria-pressed={model.id === item.id}
            className={cn(
              "h-auto min-h-24 w-full flex-col items-start justify-start gap-2 bg-card p-3 text-left whitespace-normal",
              model.id === item.id && "border-brand bg-brand/5 ring-1 ring-brand/20",
            )}
            onClick={() => onModelSelect(item.id)}
          >
            <ServiceLogo service={item.service} />
            <span className="min-w-0">
              <span className="block text-xs font-medium">{item.service}</span>
              <span className="mt-1 block text-xs leading-relaxed font-normal text-muted-foreground">
                {item.title[locale]}
              </span>
            </span>
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-sm font-medium">{model.title[locale]}</h3>
        <span className="text-xs text-muted-foreground">{t.objectCount(model.objects.length)}</span>
        {model.basis === "product" && <Badge variant="outline">{t.productModel}</Badge>}
      </div>
      <p className="-mt-2 text-xs leading-relaxed text-muted-foreground">{model.summary[locale]}</p>
      {model.basis === "product" && (
        <p className="-mt-2 border-l-2 border-brand/40 pl-3 text-xs leading-relaxed text-muted-foreground">
          {t.productModelNote}
        </p>
      )}
      <ModelAtlasDiagram
        key={model.id}
        data={data}
        selectedId={object?.id ?? null}
        onSelect={onObjectSelect}
      />
      <ModelAtlasDetails model={model} object={object} />
    </div>
  );
}
