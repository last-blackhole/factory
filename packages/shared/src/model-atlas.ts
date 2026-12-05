import * as z from "zod";
import referenceData from "./model-atlas.json";

const textSchema = z.string().trim().min(1);
const localizedTextSchema = z.strictObject({ ja: textSchema, en: textSchema });

const atlasObjectSchema = z.strictObject({
  id: textSchema,
  name: textSchema,
  uiName: localizedTextSchema,
  apiName: textSchema,
  // The documented model category, e.g. sObject or FHIR resource.
  kind: textSchema,
  // Field names include their documented API type.
  attributes: z.tuple([textSchema], textSchema),
  operations: z.array(textSchema),
});
export type AtlasObject = z.output<typeof atlasObjectSchema>;

const atlasRelationSchema = z.strictObject({
  from: textSchema,
  to: textSchema,
  label: localizedTextSchema,
  // Empty when the source does not establish an exact cardinality.
  cardinality: z.string(),
});
export type AtlasRelation = z.output<typeof atlasRelationSchema>;

const sourceSchema = z.strictObject({ title: textSchema, url: z.url({ protocol: /^https$/ }) });

export const atlasModelSchema = z
  .strictObject({
    id: textSchema,
    service: textSchema,
    title: localizedTextSchema,
    summary: localizedTextSchema,
    // Public product concepts are useful references without claiming an API schema exists.
    basis: z.enum(["api", "product"]).default("api"),
    objects: z.tuple([atlasObjectSchema], atlasObjectSchema),
    relations: z.array(atlasRelationSchema),
    sources: z.tuple([sourceSchema], sourceSchema),
    verifiedAt: z.iso.date(),
  })
  .refine(
    (model) => new Set(model.objects.map((object) => object.id)).size === model.objects.length,
    {
      error: "Object IDs must be unique within a model",
      path: ["objects"],
    },
  )
  .refine(
    (model) => {
      const ids = new Set(model.objects.map((object) => object.id));
      return model.relations.every((relation) => ids.has(relation.from) && ids.has(relation.to));
    },
    { error: "Relations must reference objects in the same model", path: ["relations"] },
  );
export type AtlasModel = z.output<typeof atlasModelSchema>;

export const atlasTopicSchema = z.strictObject({
  id: textSchema,
  title: localizedTextSchema,
  summary: localizedTextSchema,
  models: z.tuple([atlasModelSchema], atlasModelSchema),
});
export type AtlasTopic = z.output<typeof atlasTopicSchema>;

export const modelAtlasSchema = z
  .tuple([atlasTopicSchema], atlasTopicSchema)
  .refine((topics) => new Set(topics.map((topic) => topic.id)).size === topics.length, {
    error: "Topic IDs must be unique",
  })
  .refine(
    (topics) => {
      const models = topics.flatMap((topic) => topic.models);
      return new Set(models.map((model) => model.id)).size === models.length;
    },
    { error: "Model IDs must be unique across topics" },
  );

// Reviewed, deterministic reference data; never generated when opening the screen (ADR 0037).
export const MODEL_ATLAS: readonly AtlasTopic[] = modelAtlasSchema.parse(referenceData);
