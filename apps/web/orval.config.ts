import { defineConfig } from "orval";

// Generates the API client from apps/api/openapi.json: `bun run generate:api`.
// Do not edit src/generated/ by hand.
export default defineConfig({
  api: {
    input: { target: "../api/openapi.json" },
    output: {
      target: "src/generated/api.ts",
      client: "react-query",
      httpClient: "fetch",
      mode: "single",
      clean: true,
      override: {
        mutator: { path: "src/fetcher.ts", name: "fetcher" },
      },
    },
    hooks: { afterAllFilesWrite: "oxfmt" },
  },
});
