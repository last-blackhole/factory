import * as z from "zod";

// What a voice was observed from (ADR 0029). The sixth, surveys, is not named on the LP.
export const observerKinds = [
  "deal",
  "interview",
  "inquiry",
  "usage",
  "competitor",
  "survey",
] as const;
export const observerKindSchema = z.enum(observerKinds);
export type ObserverKind = z.output<typeof observerKindSchema>;

// A quote or datum with where it came from. All three parts of `source` are required.
export const signalSchema = z
  .strictObject({
    id: z.string(),
    kind: observerKindSchema,
    // The original sentence, as it was.
    quote: z.string(),
    source: z.strictObject({
      // URL or ID of the original place.
      location: z.string(),
      // Where in it, e.g. "thread 3".
      position: z.string(),
      fetchedAt: z.iso.datetime(),
    }),
    // The initiatives this signal is evidence for. May be empty.
    initiativeIds: z.array(z.string()),
  })
  .meta({ id: "Signal" });
export type Signal = z.output<typeof signalSchema>;
