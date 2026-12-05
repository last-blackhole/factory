import { describe, expect, test } from "bun:test";
import { Glob } from "bun";
import { referencePath } from "./mcp-reference.ts";
import { handWrittenPages, unrecordedPages, withoutLedgerEntries } from "./translation-ledger.ts";

const ledger = `${JSON.stringify(
  {
    files: {
      "content/index.mdx": { en: "aaaa" },
      "content/mcp-tools.mdx": { en: "bbbb" },
    },
    version: 1,
  },
  null,
  2,
)}\n`;

describe("withoutLedgerEntries", () => {
  test("drops the named pages and keeps the rest of the ledger", () => {
    expect(JSON.parse(withoutLedgerEntries(ledger, ["content/mcp-tools.mdx"]))).toEqual({
      files: { "content/index.mdx": { en: "aaaa" } },
      version: 1,
    });
  });

  test("returns the same text when the ledger holds none of the pages", () => {
    const clean = withoutLedgerEntries(ledger, ["content/mcp-tools.mdx"]);
    expect(withoutLedgerEntries(clean, ["content/mcp-tools.mdx"])).toBe(clean);
  });
});

describe("unrecordedPages", () => {
  test("names the pages that have no entry for the language", () => {
    expect(unrecordedPages(ledger, ["content/index.mdx", "content/new.mdx"], "en")).toEqual([
      "content/new.mdx",
    ]);
    expect(unrecordedPages(ledger, ["content/index.mdx"], "fr")).toEqual(["content/index.mdx"]);
  });
});

describe("handWrittenPages", () => {
  const files = [
    "content/index.mdx",
    "content/notes.md",
    "content/guides/meta.ts",
    "content/mcp-tools.mdx",
    "content/en/index.mdx",
    "content/en/notes.md",
    "content/_snippets/cli-flags.md",
    "content/guides/_intro.mdx",
  ];

  test("keeps the Japanese .md and .mdx pages, without English and generated ones", () => {
    expect(handWrittenPages(files, ["content/mcp-tools.mdx"])).toEqual([
      "content/index.mdx",
      "content/notes.md",
    ]);
  });

  test("leaves out partials, which Blume does not serve as pages", () => {
    const pages = handWrittenPages(files, []);
    expect(pages).not.toContain("content/_snippets/cli-flags.md");
    expect(pages).not.toContain("content/guides/_intro.mdx");
  });

  test("lets the ledger check reject a .md page that has no entry", () => {
    const pages = handWrittenPages(files, ["content/mcp-tools.mdx"]);
    expect(unrecordedPages(ledger, pages, "en")).toEqual(["content/notes.md"]);
  });
});

describe("blume.translations.json", () => {
  test("records the English of every hand-written Japanese page", async () => {
    const root = new URL("..", import.meta.url).pathname;
    const files = [...new Glob("content/**/*").scanSync(root)];
    const recorded = await Bun.file(`${root}blume.translations.json`).text();
    // A page listed here needs `bun run translate`, which records it.
    expect(unrecordedPages(recorded, handWrittenPages(files, [referencePath("ja")]), "en")).toEqual(
      [],
    );
  });
});
