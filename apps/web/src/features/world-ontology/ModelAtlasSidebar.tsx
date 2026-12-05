import { MODEL_ATLAS, type AtlasModel, type AtlasTopic } from "@kfc/shared/model-atlas";
import { cn } from "cn";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { useLocale } from "@/i18n/locale.ts";
import { useMessages } from "@/i18n/messages.ts";
import { worldOntologyMessages } from "./world-ontology-messages.ts";

export function ModelAtlasSidebar(props: {
  results: readonly AtlasTopic[];
  query: string;
  onQueryChange: (query: string) => void;
  topicId: string | undefined;
  model: AtlasModel | undefined;
  objectId: string | undefined;
  onTopicSelect: (topic: AtlasTopic) => void;
  onObjectSelect: (id: string) => void;
}) {
  const t = useMessages(worldOntologyMessages);
  const [locale] = useLocale();
  const count = props.results.reduce((total, item) => total + item.models.length, 0);
  return (
    <aside
      aria-label={t.topics}
      className="flex min-w-0 flex-col gap-5 rounded-xl border bg-card p-3"
    >
      <div>
        <h2 className="mb-2 text-sm font-medium">{t.atlas}</h2>
        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label={t.search}
            placeholder={t.searchPlaceholder}
            value={props.query}
            className="h-9 pl-8 text-xs"
            onChange={(event) => props.onQueryChange(event.target.value)}
          />
        </div>
        <p aria-live="polite" className="mt-2 text-xs text-muted-foreground">
          {props.query.trim() ? t.resultCount(count) : t.count(MODEL_ATLAS.length, count)}
        </p>
      </div>
      <nav aria-label={t.topics}>
        <h3 className="mb-2 text-xs text-muted-foreground">{t.topics}</h3>
        <ul className="space-y-1">
          {props.results.map((item) => (
            <li key={item.id}>
              <Button
                variant="ghost"
                aria-label={item.title[locale]}
                aria-pressed={props.topicId === item.id}
                className={cn(
                  "h-auto min-h-11 w-full justify-start gap-2 px-2 py-2 text-left whitespace-normal",
                  props.topicId === item.id && "bg-muted",
                )}
                onClick={() => props.onTopicSelect(item)}
              >
                <span className="min-w-0 flex-1 text-xs leading-relaxed">{item.title[locale]}</span>
                <span className="font-mono text-xs text-muted-foreground">
                  {item.models.length}
                </span>
              </Button>
            </li>
          ))}
        </ul>
      </nav>
      {props.model && (
        <section aria-label={t.objects} className="border-t pt-3">
          <h3 className="mb-2 flex items-baseline justify-between text-xs text-muted-foreground">
            {t.objects}
            <span className="font-mono">{props.model.objects.length}</span>
          </h3>
          <ul className="space-y-1">
            {props.model.objects.map((item) => (
              <li key={item.id}>
                <Button
                  variant="ghost"
                  aria-pressed={props.objectId === item.id}
                  className={cn(
                    "min-h-9 w-full justify-start overflow-hidden text-xs font-normal",
                    props.objectId === item.id && "bg-muted",
                  )}
                  onClick={() => props.onObjectSelect(item.id)}
                >
                  <span className="truncate font-mono">{item.name}</span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="border-t pt-3 text-xs text-muted-foreground">
        <p className="mb-1 font-medium">{t.collection}</p>
        <p className="leading-relaxed">{t.collectionNote}</p>
      </div>
    </aside>
  );
}
