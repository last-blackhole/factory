import * as z from "zod";

// How long a run may stay silent before the screen calls it "no_response" (ADR 0054).
export const factoryRunSilenceMs = 6 * 60 * 60 * 1000;

// A factory session started from the decision screen (ADR 0054). The status is derived from the
// results that came back through `report_result` after the run started:
// - running: nothing came back yet
// - completed / abandoned: the outcome of the latest result that came back
// - no_response: nothing came back within `factoryRunSilenceMs`
export const factoryRunStatusSchema = z.enum(["running", "completed", "abandoned", "no_response"]);
export type FactoryRunStatus = z.output<typeof factoryRunStatusSchema>;

export const factoryRunSchema = z
  .strictObject({
    sessionUrl: z.url(),
    startedAt: z.iso.datetime(),
    status: factoryRunStatusSchema,
    // The pull requests the results of this run reported, in the order they came back.
    pullRequests: z.array(z.url()),
  })
  .meta({ id: "FactoryRun" });
export type FactoryRun = z.output<typeof factoryRunSchema>;
