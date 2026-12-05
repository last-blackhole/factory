import { schema } from "@kfc/db";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";

export type Bindings = {
  DB: D1Database;
  // "true" turns on POST /api/demo/reset. Unset or anything else: the route answers 404.
  DEMO_RESET_ENABLED?: string;
  // Sentry (ADR 0053). Set at deploy time from the workflow's environment; unset locally.
  SENTRY_DSN?: string;
  SENTRY_ENVIRONMENT?: string;
  SENTRY_RELEASE?: string;
};

export type Database = DrizzleD1Database<typeof schema>;

export const createDatabase = (d1: D1Database): Database => drizzle(d1, { schema });
