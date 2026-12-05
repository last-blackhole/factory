// Writes the OpenAPI document to apps/api/openapi.json: `bun run openapi`.
// The web app generates its API client from that file with orval.
import { app, openApiConfig } from "../src/app.ts";

const path = new URL("../openapi.json", import.meta.url).pathname;
await Bun.write(path, `${JSON.stringify(app.getOpenAPI31Document(openApiConfig), null, 2)}\n`);
console.log(`Wrote ${path}`);
