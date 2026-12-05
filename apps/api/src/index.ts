import { withSentry } from "@sentry/cloudflare";
import { app } from "./app.ts";
import type { Bindings } from "./env.ts";

// Errors go to Sentry (ADR 0018, 0053). Without SENTRY_DSN, the SDK sends nothing.
export default withSentry(
  (env: Bindings) => ({
    dsn: env.SENTRY_DSN,
    environment: env.SENTRY_ENVIRONMENT,
    release: env.SENTRY_RELEASE,
  }),
  app,
);
