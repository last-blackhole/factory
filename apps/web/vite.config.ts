import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// `bun run e2e` sets this, so that its runs keep their own local D1 and never
// touch the one `bun run dev` uses (.cloudflare/state).
const stateDir = process.env["LOCAL_STATE_DIR"];

// Sentry (ADR 0053), for the browser. Named one by one, so that no other
// SENTRY_* variable (such as an auth token) can reach the bundle.
const sentryEnv = (name: string) => JSON.stringify(process.env[name] ?? "");

export default defineConfig({
  define: {
    "import.meta.env.SENTRY_DSN": sentryEnv("SENTRY_DSN"),
    "import.meta.env.SENTRY_ENVIRONMENT": sentryEnv("SENTRY_ENVIRONMENT"),
    "import.meta.env.SENTRY_RELEASE": sentryEnv("SENTRY_RELEASE"),
  },
  plugins: [
    react(),
    tailwindcss(),
    cloudflare(stateDir ? { persistState: { path: stateDir } } : {}),
  ],
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
});
