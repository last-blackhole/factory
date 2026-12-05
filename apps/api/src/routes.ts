// The API contract: every route, with its request and response schemas.
// `app.ts` implements these routes, and the OpenAPI document is generated from them.
import { createRoute, z } from "@hono/zod-openapi";
import {
  decisionSchema,
  factoryRunSchema,
  gateSchema,
  initiativeDecisionSchema,
  initiativeDetailSchema,
  initiativeSummarySchema,
  newDecisionSchema,
  newInitiativeDecisionSchema,
  localeSchema,
  newBehaviorEventSchema,
  signalSchema,
} from "@kfc/shared";

// Named with `.meta`, not `.openapi`: `.openapi` is only on schemas created after
// @hono/zod-openapi is loaded, which depends on import order.
const Decision = decisionSchema.meta({ id: "Decision" });
const NewDecision = newDecisionSchema.meta({ id: "NewDecision" });

export const ErrorResponse = z
  .object({
    error: z.string(),
    issues: z.array(z.unknown()).optional(),
  })
  .openapi("ErrorResponse");

// The language of the demo text. Scores, order and Gate never depend on it.
const localeQuery = z.object({ locale: localeSchema.default("ja") });

const json = <T extends z.ZodType>(schema: T, description: string) => ({
  content: { "application/json": { schema } },
  description,
});

export const healthRoute = createRoute({
  method: "get",
  path: "/health",
  operationId: "getHealth",
  tags: ["system"],
  summary: "Check that the API is up",
  responses: {
    200: json(z.object({ ok: z.literal(true) }), "The API is up"),
  },
});

export const listDecisionsRoute = createRoute({
  method: "get",
  path: "/decisions",
  operationId: "listDecisions",
  tags: ["decisions"],
  summary: "List the latest 100 decisions, newest first",
  responses: {
    200: json(z.object({ decisions: z.array(Decision) }), "The decisions"),
  },
});

export const createDecisionRoute = createRoute({
  method: "post",
  path: "/decisions",
  operationId: "createDecision",
  tags: ["decisions"],
  summary: "Record a decision. Decisions are only ever added, never updated or deleted",
  request: {
    body: { ...json(NewDecision, "The decision to record"), required: true },
  },
  responses: {
    201: json(z.object({ decision: Decision }), "The recorded decision"),
    400: json(ErrorResponse, "The decision is invalid"),
  },
});

export const listSignalsRoute = createRoute({
  method: "get",
  path: "/signals",
  operationId: "listSignals",
  tags: ["signals"],
  summary: "List the signals (voices), newest fetched first",
  request: { query: localeQuery },
  responses: {
    200: json(z.object({ signals: z.array(signalSchema) }), "The signals"),
  },
});

export const listInitiativesRoute = createRoute({
  method: "get",
  path: "/initiatives",
  operationId: "listInitiatives",
  tags: ["initiatives"],
  summary:
    "List the initiatives: not yet agreed ones by best RICE score, then agreed ones by newest decision",
  request: { query: localeQuery },
  responses: {
    200: json(z.object({ initiatives: z.array(initiativeSummarySchema) }), "The initiatives"),
  },
});

const initiativeParams = z.object({ id: z.string() });

export const getInitiativeRoute = createRoute({
  method: "get",
  path: "/initiatives/{id}",
  operationId: "getInitiative",
  tags: ["initiatives"],
  summary: "Get an initiative with its candidates, evidence, Gate and current decision",
  request: { params: initiativeParams, query: localeQuery },
  responses: {
    200: json(z.object({ initiative: initiativeDetailSchema }), "The initiative"),
    404: json(ErrorResponse, "There is no such initiative"),
  },
});

const GateNotPassed = z
  .object({ error: z.literal("gate_not_passed"), gate: gateSchema })
  .meta({ id: "GateNotPassedResponse" });
const DecisionConflict = z
  .object({ error: z.literal("decision_conflict") })
  .meta({ id: "DecisionConflictResponse" });

export const createInitiativeDecisionRoute = createRoute({
  method: "post",
  path: "/initiatives/{id}/decisions",
  operationId: "createInitiativeDecision",
  tags: ["initiatives"],
  summary:
    "Agree on an initiative: add a decision, which becomes the current one, and set the initiative to agreed. Decisions are only ever added",
  request: {
    params: initiativeParams,
    body: { ...json(newInitiativeDecisionSchema, "The decision to add"), required: true },
  },
  responses: {
    201: json(z.object({ decision: initiativeDecisionSchema }), "The decision that was added"),
    400: json(
      ErrorResponse,
      "invalid_decision (the input does not fit the schema, or the candidate is not this initiative's) or measurement_required (the initiative has no measurement)",
    ),
    404: json(ErrorResponse, "There is no such initiative"),
    409: json(
      z.discriminatedUnion("error", [GateNotPassed, DecisionConflict]),
      "gate_not_passed (a check is missing; `gate` says which) or decision_conflict (another decision took the number first)",
    ),
  },
});

const RunError = <T extends string>(error: T, id: string) =>
  z.object({ error: z.literal(error) }).meta({ id });

export const launchFactoryRunRoute = createRoute({
  method: "post",
  path: "/initiatives/{id}/runs",
  operationId: "launchFactoryRun",
  tags: ["initiatives"],
  summary:
    "Start a factory session (a Claude Code routine) for the current decision of an initiative. The session reports its pull requests back through report_result",
  request: { params: initiativeParams },
  responses: {
    201: json(z.object({ run: factoryRunSchema }), "The run that was started"),
    404: json(ErrorResponse, "There is no such initiative"),
    409: json(
      z.discriminatedUnion("error", [
        RunError("not_launchable", "NotLaunchableResponse"),
        RunError("run_in_progress", "RunInProgressResponse"),
      ]),
      "not_launchable (no decision, or a decision not to build) or run_in_progress (a run of this decision has not come back yet)",
    ),
    502: json(RunError("fire_failed", "FireFailedResponse"), "The routine refused to start"),
    503: json(
      RunError("factory_not_configured", "FactoryNotConfiguredResponse"),
      "The routine's URL and token are not set",
    ),
  },
});

export const resetDemoRoute = createRoute({
  method: "post",
  path: "/demo/reset",
  operationId: "resetDemo",
  tags: ["demo"],
  summary:
    "Start the demo over: delete every initiative decision, with its results and factory runs, and put the decided initiatives back to in_review. Signals, evidence, initiatives and candidates are kept",
  responses: {
    200: json(z.object({ deletedDecisions: z.int().min(0) }), "How many decisions were deleted"),
    404: json(
      ErrorResponse,
      "demo_reset_disabled (the environment does not turn the reset on, as in production)",
    ),
  },
});

export const recordBehaviorEventRoute = createRoute({
  method: "post",
  path: "/events",
  operationId: "recordBehaviorEvent",
  tags: ["events"],
  summary:
    "Record what a person did in Last Blackhole (ADR 0013). Events are only ever added, never updated or deleted",
  request: {
    body: {
      ...json(newBehaviorEventSchema.meta({ id: "NewBehaviorEvent" }), "The behavior event"),
      required: true,
    },
  },
  responses: {
    202: { description: "The event was recorded" },
    400: json(
      ErrorResponse,
      "invalid_event (the name is not a known event, or a field is missing)",
    ),
  },
});

export const notifySlackRoute = createRoute({
  method: "post",
  path: "/notifications/slack",
  operationId: "notifySlack",
  tags: ["notifications"],
  summary:
    "Post a message to the team's Slack channel through the Worker (ADR 0057). Called by GitHub Actions with the NOTIFICATIONS_TOKEN as a bearer token",
  request: {
    body: {
      ...json(
        z.strictObject({ text: z.string().min(1).max(40000) }).meta({ id: "SlackNotification" }),
        "The message, in the shape of a Slack Incoming Webhook payload",
      ),
      required: true,
    },
  },
  responses: {
    202: { description: "Slack accepted the message" },
    400: json(ErrorResponse, "invalid_notification (no text, or text over 40,000 characters)"),
    401: json(ErrorResponse, "unauthorized (no bearer token, or the wrong one)"),
    502: json(ErrorResponse, "slack_failed (Slack did not accept the message)"),
    503: json(
      ErrorResponse,
      "notifications_not_configured (the Worker has no NOTIFICATIONS_TOKEN or SLACK_WEBHOOK_URL)",
    ),
  },
});
