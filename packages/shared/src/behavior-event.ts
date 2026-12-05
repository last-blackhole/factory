import * as z from "zod";

// Behavior events (ADR 0013): what people did in Last Blackhole itself, the product this factory
// builds. Gate B counts them to judge whether the expected behavior appeared (ADR 0036).
// A decision's measurement names one of these.
export const behaviorEventNames = [
  // A decision's prompt reached the clipboard, to be handed to a coding agent.
  "prompt_copied",
] as const;

export const behaviorEventNameSchema = z.enum(behaviorEventNames);
export type BehaviorEventName = z.output<typeof behaviorEventNameSchema>;

// `simulated`: a persona agent driving the screen (Playwright). `real`: everyone else.
// Both are kept in the same table so the two can be compared.
export const behaviorActorSchema = z.enum(["simulated", "real"]);
export type BehaviorActor = z.output<typeof behaviorActorSchema>;

// What the screen sends. No other properties, so that nothing about the person is sent.
export const newBehaviorEventSchema = z.strictObject({
  name: behaviorEventNameSchema,
  actor: behaviorActorSchema,
  // A random id kept for one browser tab, to tell one person's repeats from many people.
  sessionId: z.uuid(),
});
export type NewBehaviorEvent = z.output<typeof newBehaviorEventSchema>;
