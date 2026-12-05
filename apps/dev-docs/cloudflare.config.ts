import { defineConfig } from "cf/config";

// The docs are a separate, assets-only Worker (ADR 0048). There is no
// entrypoint: `cf deploy ./dist` uploads the static site that `blume build`
// writes to dist/.
export default defineConfig({
  worker: {
    name: "c0mpiled-kfc-dev-docs",
    compatibilityDate: "2026-11-27",
    assets: {
      // Blume writes each page as <route>/index.html and links to it without
      // the trailing slash.
      htmlHandling: "drop-trailing-slash",
      notFoundHandling: "404-page",
    },
  },
});
