import { schema } from "@kfc/db";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";

export type Bindings = {
  DB: D1Database;
  // "true" turns on POST /api/demo/reset. Unset or anything else: the route answers 404.
  DEMO_RESET_ENABLED?: string;
  // The Claude Code routine that the decision screen starts (ADR 0054): the fire URL from the
  // routine's API trigger, and its token. Worker secrets, registered by a person. Unset: the start
  // answers 503.
  FACTORY_ROUTINE_URL?: string;
  FACTORY_ROUTINE_TOKEN?: string;
  // Slack notifications from GitHub Actions (ADR 0057): the bearer token Actions sends, and the
  // Incoming Webhook the Worker forwards to. Worker secrets, registered by a person. Unset: the
  // route answers 503, and Actions posts to Slack directly.
  NOTIFICATIONS_TOKEN?: string;
  SLACK_WEBHOOK_URL?: string;
  // Sentry (ADR 0053). Set at deploy time from the workflow's environment; unset locally.
  SENTRY_DSN?: string;
  SENTRY_ENVIRONMENT?: string;
  SENTRY_RELEASE?: string;
};

export type Database = DrizzleD1Database<typeof schema>;

export const createDatabase = (d1: D1Database): Database => drizzle(d1, { schema });
