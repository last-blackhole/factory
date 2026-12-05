// Writes the MCP tool reference from the tool definitions, one page per
// language (ADR 0051): `bun run generate`. Runs before every `dev`, `build`,
// `test` and `translate`.
import { locales, mcpTools } from "@kfc/shared";
import { referencePath, renderMcpReference } from "../src/mcp-reference.ts";
import { withoutLedgerEntries } from "../src/translation-ledger.ts";

const fromRoot = (path: string) => new URL(`../${path}`, import.meta.url).pathname;

for (const locale of locales) {
  const path = fromRoot(referencePath(locale));
  await Bun.write(path, renderMcpReference(mcpTools, locale));
  console.log(`Wrote ${path}`);
}

// `blume translate` records every page it finds, the generated one included.
const ledger = Bun.file(fromRoot("blume.translations.json"));
if (await ledger.exists()) {
  const recorded = await ledger.text();
  const kept = withoutLedgerEntries(recorded, [referencePath("ja")]);
  if (kept !== recorded) await Bun.write(ledger, kept);
}
