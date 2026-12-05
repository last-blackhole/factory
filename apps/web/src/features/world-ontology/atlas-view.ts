import type { Locale } from "@kfc/shared";
import type { AtlasModel, AtlasTopic } from "@kfc/shared/model-atlas";
import type { OntologyData } from "../org-ontology/ontology-data.ts";

// Search the reviewed collection in both languages, including the official API vocabulary.
export function searchAtlas(topics: readonly AtlasTopic[], query: string): readonly AtlasTopic[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return topics;
  return topics.flatMap((topic) => {
    const models = topic.models.filter((model) => {
      const text = [
        ...Object.values(topic.title),
        model.service,
        ...Object.values(model.title),
        ...Object.values(model.summary),
        ...model.objects.flatMap((object) => [
          object.name,
          ...Object.values(object.uiName),
          object.apiName,
          object.kind,
          ...object.attributes,
          ...object.operations,
        ]),
        ...model.sources.flatMap((source) => [source.title, source.url]),
      ]
        .join(" ")
        .toLowerCase();
      // Short abbreviations such as YC should not match the middle of PolicyCenter.
      return words.every((word) =>
        /^[a-z]{2}$/.test(word)
          ? new RegExp(`(^|[^a-z0-9])${word}($|[^a-z0-9])`).test(text)
          : text.includes(word),
      );
    });
    const [first, ...rest] = models;
    if (!first) return [];
    const match: AtlasTopic = { ...topic, models: [first, ...rest] };
    return [match];
  });
}

// Reuse the Org Ontology viewer without inventing a second diagram format.
export function atlasOntology(model: AtlasModel, locale: Locale): OntologyData {
  return {
    groups: [{ id: model.id, name: model.service }],
    objects: model.objects.map((object) => ({
      id: object.id,
      name: object.name,
      sub: object.apiName,
      group: model.id,
      actor: "auto",
      fields: object.attributes.map((name) => ({ name })),
    })),
    relations: model.relations.map((relation) => {
      const [fromCard = "", toCard = ""] = relation.cardinality.split(":");
      return {
        from: relation.from,
        to: relation.to,
        label: relation.label[locale],
        fromCard,
        toCard,
      };
    }),
  };
}
