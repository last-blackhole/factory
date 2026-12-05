import type { AtlasModel, AtlasObject } from "@kfc/shared/model-atlas";
import { ExternalLink } from "lucide-react";
import { useLocale } from "@/i18n/locale.ts";
import { useMessages } from "@/i18n/messages.ts";
import { findServiceLogo } from "./ServiceLogo.tsx";
import { worldOntologyMessages } from "./world-ontology-messages.ts";

export function ModelAtlasDetails({
  model,
  object,
}: {
  model: AtlasModel;
  object: AtlasObject | undefined;
}) {
  const t = useMessages(worldOntologyMessages);
  const [locale] = useLocale();
  const logo = findServiceLogo(model.service);
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(15rem,0.8fr)]">
      <section aria-label={t.objectDetails} className="min-w-0 rounded-xl border bg-card p-4">
        <h3 className="text-sm font-medium">{t.objectDetails}</h3>
        {object ? (
          <div className="mt-3 space-y-4 text-xs">
            <h4 className="font-mono text-sm font-medium">{object.name}</h4>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2">
              <dt className="text-muted-foreground">{t.uiName}</dt>
              <dd>{object.uiName[locale]}</dd>
              <dt className="text-muted-foreground">{t.apiName}</dt>
              <dd className="break-words font-mono">{object.apiName}</dd>
              <dt className="text-muted-foreground">{t.kind}</dt>
              <dd>{object.kind}</dd>
            </dl>
            <div>
              <h4 className="mb-1 text-muted-foreground">{t.attributes}</h4>
              <ul className="space-y-1 break-words font-mono">
                {object.attributes.map((attribute) => (
                  <li key={attribute}>{attribute}</li>
                ))}
              </ul>
            </div>
            {object.operations.length > 0 ? (
              <div>
                <h4 className="mb-1 text-muted-foreground">{t.operations}</h4>
                <ul className="space-y-1 break-words font-mono">
                  {object.operations.map((operation) => (
                    <li key={operation}>{operation}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-muted-foreground">{t.noOperations}</p>
            )}
          </div>
        ) : (
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t.selectObject}</p>
        )}
      </section>
      <section aria-label={t.sources} className="min-w-0 rounded-xl border bg-card p-4">
        <h3 className="text-sm font-medium">{t.sources}</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          <time dateTime={model.verifiedAt}>{model.verifiedAt}</time> · {t.verified}
        </p>
        <ul aria-label={t.sources} className="mt-3 flex flex-col gap-2">
          {model.sources.map((source) => (
            <li key={source.url}>
              <a
                href={source.url}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-8 items-start gap-2 rounded text-xs text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
              >
                <ExternalLink aria-hidden className="mt-0.5 size-3 shrink-0" />
                <span className="min-w-0 break-words">{source.title}</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{t.sourceNote}</p>
        {logo && (
          <p className="mt-2 text-xs text-muted-foreground">
            <a
              href={logo.sourcePage}
              target="_blank"
              rel="noreferrer"
              className="rounded underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              {t.logoSource}
            </a>
            {logo.kind === "company" && <span> · {t.companyLogo}</span>}
          </p>
        )}
      </section>
    </div>
  );
}
