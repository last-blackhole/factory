// Blume records, for each Japanese page, which revision its English was
// written from (blume.translations.json). `blume translate --check` fails
// when a Japanese page has changed since (ADR 0051).
//
// The generated pages must stay out of that record. Both languages are
// regenerated together, so their English is never stale, but the record would
// call it stale on every change to the tool definitions.

type Ledger = {
  files: Record<string, Record<string, string>>;
};

/**
 * Removes the entries of `paths` from the ledger. Returns the text unchanged
 * when it holds none of them.
 */
export function withoutLedgerEntries(ledgerJson: string, paths: readonly string[]): string {
  // Blume writes the ledger and owns its shape.
  const ledger = JSON.parse(ledgerJson) as Ledger;
  const tracked = paths.filter((path) => path in ledger.files);
  if (tracked.length === 0) return ledgerJson;
  const files = Object.fromEntries(
    Object.entries(ledger.files).filter(([path]) => !tracked.includes(path)),
  );
  return `${JSON.stringify({ ...ledger, files }, null, 2)}\n`;
}

/**
 * The pages whose translation into `locale` the ledger does not record.
 * `blume translate --check` never fails for such a page, however old its
 * translation is, so every hand-written page has to be recorded.
 */
export function unrecordedPages(
  ledgerJson: string,
  pages: readonly string[],
  locale: string,
): string[] {
  const ledger = JSON.parse(ledgerJson) as Ledger;
  return pages.filter((page) => ledger.files[page]?.[locale] === undefined);
}

// Blume keeps a file out of the routes when its name or one of its folders
// starts with an underscore. Pages include such a file as a partial.
const isPartial = (file: string) => file.split("/").some((segment) => segment.startsWith("_"));

/**
 * The Japanese pages a person writes, out of the files under content/.
 * Blume reads both .md and .mdx as pages, except partials. English lives
 * under content/en/, and `generated` names the pages that a script writes.
 */
export function handWrittenPages(files: readonly string[], generated: readonly string[]): string[] {
  return files
    .filter(
      (file) =>
        /\.mdx?$/.test(file) &&
        !isPartial(file) &&
        !file.startsWith("content/en/") &&
        !generated.includes(file),
    )
    .toSorted();
}
