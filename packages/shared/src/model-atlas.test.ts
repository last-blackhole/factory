import { describe, expect, test } from "bun:test";
import { atlasModelSchema, MODEL_ATLAS, modelAtlasSchema } from "./model-atlas.ts";

const example = MODEL_ATLAS[0]!.models[0]!;

describe("Model atlas reference data", () => {
  test("ships the five reviewed comparisons with three services each", () => {
    expect(MODEL_ATLAS).toHaveLength(5);
    for (const topic of MODEL_ATLAS) {
      expect(topic.models).toHaveLength(3);
      for (const model of topic.models) {
        expect(model.verifiedAt).toBe("2026-12-05");
        for (const source of model.sources) {
          expect(new URL(source.url).hostname).toMatch(
            /^(docs\.aws\.amazon\.com|developer\.zendesk\.com|developer\.salesforce\.com|help\.salesforce\.com|www\.twilio\.com|assets\.flex\.twilio\.com|sdk-cdn\.mypurecloud\.com|developers\.intercom\.com|docs\.guidewire\.com|docs\.socotra\.com|hl7\.org)$/,
          );
        }
      }
    }
  });

  test("requires an HTTPS source, both translations, and a real confirmation date", () => {
    expect(atlasModelSchema.safeParse({ ...example, sources: [] }).success).toBe(false);
    expect(
      atlasModelSchema.safeParse({
        ...example,
        sources: [{ title: "Unsafe", url: "javascript:alert(1)" }],
      }).success,
    ).toBe(false);
    expect(atlasModelSchema.safeParse({ ...example, title: { ja: "モデル" } }).success).toBe(false);
    expect(atlasModelSchema.safeParse({ ...example, verifiedAt: "2026-02-30" }).success).toBe(
      false,
    );
  });

  test("rejects duplicate IDs and dangling relationships before rendering", () => {
    expect(
      atlasModelSchema.safeParse({ ...example, objects: [...example.objects, example.objects[0]] })
        .success,
    ).toBe(false);
    expect(
      atlasModelSchema.safeParse({
        ...example,
        relations: [
          {
            from: "missing",
            to: example.objects[0]!.id,
            label: { ja: "関係", en: "relation" },
            cardinality: "",
          },
        ],
      }).success,
    ).toBe(false);
    expect(modelAtlasSchema.safeParse([...MODEL_ATLAS, MODEL_ATLAS[0]]).success).toBe(false);
    expect(
      modelAtlasSchema.safeParse([{ ...MODEL_ATLAS[0], models: [example, example] }]).success,
    ).toBe(false);
  });
});
