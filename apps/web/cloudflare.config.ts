import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "../api/src/index.ts" with { type: "cf-worker" };

// Local development uses this fixed ID so that `bun run migrate:local` and
// `bun run dev` open the same local database. It is not a real database.
export const LOCAL_DB_ID = "00000000-0000-4000-8000-000000000000";

// Previews (one per pull request) share a separate database, so that test
// data never reaches the production Ledger.
export const PREVIEW_DB_NAME = "c0mpiled-kfc-preview";

// A preview binds D1 by ID. With only a name, the preview deploys but every
// query fails. This is `d1_preview_id` in infra/cloudflare: if Terraform ever
// recreates the database, update it here.
export const PREVIEW_DB_ID = "898aa08f-6b2b-43cd-bc86-d6ae0f5ae784";

const database = (mode: string | undefined, isPreview: boolean) => {
  if (mode === "development") return { name: "c0mpiled-kfc", id: LOCAL_DB_ID };
  if (isPreview) return { name: PREVIEW_DB_NAME, id: PREVIEW_DB_ID };
  // Without an id, `cf deploy` finds the database by name, and creates it on
  // the first deploy.
  return { name: "c0mpiled-kfc" };
};

// The factory routine (ADR 0054) in local development. The e2e run sets both variables to a stub it
// starts itself, so that it never depends on, or fires, the routine in someone's `.dev.vars`.
// Otherwise they are secrets from `.dev.vars`. Outside local development they are Worker secrets
// that a person registers.
const localRoutine = () => {
  const url = process.env["FACTORY_ROUTINE_URL"];
  const token = process.env["FACTORY_ROUTINE_TOKEN"];
  if (url && token) {
    return { FACTORY_ROUTINE_URL: bindings.text(url), FACTORY_ROUTINE_TOKEN: bindings.text(token) };
  }
  return { FACTORY_ROUTINE_URL: bindings.secret(), FACTORY_ROUTINE_TOKEN: bindings.secret() };
};

// Sentry (ADR 0053). The deploy and preview workflows set these; locally they
// are unset, and the SDK sends nothing. vite.config.ts gives the same values to
// the browser.
const sentry = () => {
  const dsn = process.env["SENTRY_DSN"];
  if (!dsn) return {};
  return {
    SENTRY_DSN: bindings.text(dsn),
    SENTRY_ENVIRONMENT: bindings.text(process.env["SENTRY_ENVIRONMENT"] ?? "production"),
    ...(process.env["SENTRY_RELEASE"]
      ? { SENTRY_RELEASE: bindings.text(process.env["SENTRY_RELEASE"]) }
      : {}),
  };
};

// One Worker serves everything (ADR 0017, 0040): the API (apps/api) answers
// /api/*, and every other path gets this app's Vite build as static assets.
export default defineConfig(({ mode, isPreview }) => ({
  worker: {
    name: "c0mpiled-kfc",
    compatibilityDate: "2026-11-27",
    // @sentry/cloudflare needs AsyncLocalStorage, from nodejs_compat.
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    assets: {
      // Unknown paths get index.html, so that the SPA can route them.
      notFoundHandling: "single-page-application",
      // /.well-known/* goes to the Worker, which answers 404. Served as an
      // asset, it would get index.html, and an MCP client that looks there
      // for OAuth metadata would fail to parse it as JSON.
      runWorkerFirst: ["/api/*", "/.well-known/*"],
    },
    // Workers' built-in OpenTelemetry (ADR 0055): every request gets a trace,
    // with spans for fetch and D1, viewed in the Cloudflare dashboard. Sentry
    // keeps errors only (ADR 0053).
    observability: {
      enabled: true,
      logs: { enabled: true, invocationLogs: true },
      traces: { enabled: true, headSamplingRate: 1 },
    },
    env: {
      DB: bindings.d1(database(mode, isPreview)),
      // POST /api/demo/reset deletes every decision and has no auth, so it is on only for local
      // development and previews. Production leaves it off.
      ...(mode === "development" || isPreview ? { DEMO_RESET_ENABLED: bindings.text("true") } : {}),
      ...(mode === "development" ? localRoutine() : {}),
      ...sentry(),
    },
  },
}));
