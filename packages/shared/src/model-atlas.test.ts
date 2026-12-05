import { describe, expect, test } from "bun:test";
import { atlasModelSchema, MODEL_ATLAS, modelAtlasSchema } from "./model-atlas.ts";

const example = MODEL_ATLAS[0]!.models[0]!;

describe("Model atlas reference data", () => {
  test("keeps the original comparisons and adds the seven Callwell references", () => {
    expect(MODEL_ATLAS).toHaveLength(7);
    expect(MODEL_ATLAS.flatMap((topic) => topic.models)).toHaveLength(22);
    const originals = new Set([
      "contact-records",
      "handoffs",
      "wrap-up",
      "grounded-answers",
      "insurance-claims",
    ]);
    for (const topic of MODEL_ATLAS) {
      if (originals.has(topic.id)) expect(topic.models).toHaveLength(3);
      for (const model of topic.models) {
        expect(model.verifiedAt).toBe("2026-12-05");
        for (const source of model.sources) {
          expect(new URL(source.url).hostname).toMatch(
            /^(docs\.aws\.amazon\.com|developer\.zendesk\.com|developer\.salesforce\.com|help\.salesforce\.com|www\.twilio\.com|assets\.flex\.twilio\.com|sdk-cdn\.mypurecloud\.com|developers\.intercom\.com|docs\.guidewire\.com|docs\.socotra\.com|hl7\.org|sierra\.ai|decagon\.ai|cresta\.com|developers\.cresta\.com|www\.liberate\.ai|docs\.vapi\.ai|docs\.retellai\.com|docs\.bland\.ai|www\.ycombinator\.com)$/,
          );
        }
      }
    }
  });

  test("distinguishes public product concepts from documented API models", () => {
    const competitors = MODEL_ATLAS.find((topic) => topic.id === "callwell-competitors")!;
    expect(competitors.models.map((model) => model.service)).toEqual([
      "Sierra",
      "Decagon",
      "Cresta",
      "Liberate",
    ]);
    expect(competitors.models.every((model) => model.basis === "product")).toBe(true);
    const platforms = MODEL_ATLAS.find((topic) => topic.id === "voice-agent-platforms")!;
    expect(platforms.models.map((model) => model.service)).toEqual([
      "Vapi",
      "Retell AI",
      "Bland AI",
    ]);
    for (const model of platforms.models) {
      expect(model.basis).toBe("api");
      expect(
        model.sources.some((source) =>
          source.url.startsWith("https://www.ycombinator.com/companies/"),
        ),
      ).toBe(true);
    }
    expect(atlasModelSchema.parse({ ...example, basis: undefined }).basis).toBe("api");
    expect(atlasModelSchema.safeParse({ ...example, basis: "unknown" }).success).toBe(false);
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
