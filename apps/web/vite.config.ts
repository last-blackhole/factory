import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// `bun run e2e` sets this, so that its runs keep their own local D1 and never
// touch the one `bun run dev` uses (.cloudflare/state).
const stateDir = process.env["LOCAL_STATE_DIR"];

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    cloudflare(stateDir ? { persistState: { path: stateDir } } : {}),
  ],
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
});
