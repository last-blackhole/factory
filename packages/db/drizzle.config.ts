import { defineConfig } from "drizzle-kit";

// Generates SQL migrations from the schema: `bun run generate`.
// Applying them to D1 is done from apps/api (see its README).
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/schema.ts",
  out: "./migrations",
});
