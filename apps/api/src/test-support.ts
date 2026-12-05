// Test support: an in-memory stand-in for D1.
//
// D1 does not run on Bun (ADR 0015), so tests use Bun's SQLite behind the small
// part of the D1 API that Drizzle calls. The real migrations are applied, so the
// tables match production. Used by the API tests and the web tests.
import { Database } from "bun:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

type Param = string | number | bigint | boolean | null | Uint8Array;

type Statement = {
  sql: string;
  params: Param[];
  bind: (...next: Param[]) => Statement;
  all: () => Promise<{ results: unknown[]; success: true; meta: object }>;
  raw: () => Promise<unknown[][]>;
  run: () => Promise<{ results: never[]; success: true; meta: object }>;
};

type Options = {
  // Also apply the demo data migrations (`NNNN_seed_*.sql`). Off by default: tests create the rows
  // they need, so changing the demo data does not break them.
  seed?: boolean;
};

const migrationsDir = join(import.meta.dir, "../../../packages/db/migrations");

export const isSeedMigration = (file: string): boolean => file.includes("_seed_");

// The text columns that exist as `_ja` and `_en` pairs.
const translated = new Set([
  "quote",
  "title",
  "problem",
  "summary",
  "reuses",
  "user_story_persona",
  "user_story_job",
  "user_story_change",
  "objective",
  "key_result",
  "measure_threshold",
]);

// Inserts one row with the column names as keys, e.g. `{ source_location: "..." }`. A key in the
// translated set, e.g. `title`, fills both `title_ja` (as given) and `title_en` ("EN " + as
// given). Give `title_ja` or `title_en` yourself to set one language alone.
export const insertRow = async (
  db: D1Database,
  table: string,
  row: Record<string, Param>,
): Promise<void> => {
  const expanded: Record<string, Param> = {};
  for (const [key, value] of Object.entries(row)) {
    if (!translated.has(key)) continue;
    expanded[`${key}_ja`] = value;
    expanded[`${key}_en`] = typeof value === "string" ? `EN ${value}` : value;
  }
  // A column named in full wins over the one filled in from a short key.
  for (const [key, value] of Object.entries(row)) if (!translated.has(key)) expanded[key] = value;
  const columns = Object.keys(expanded);
  const marks = columns.map(() => "?").join(", ");
  await db
    .prepare(`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${marks})`)
    .bind(...Object.values(expanded))
    .run();
};

export function createTestDatabase({ seed = false }: Options = {}): D1Database {
  const sqlite = new Database(":memory:");
  // SQLite does not check foreign keys by default. D1 always does.
  sqlite.exec("PRAGMA foreign_keys = ON");
  for (const file of readdirSync(migrationsDir).sort()) {
    if (!file.endsWith(".sql") || (isSeedMigration(file) && !seed)) continue;
    // D1 applies each migration file in one transaction, so deferred foreign keys are checked at its end.
    const sql = readFileSync(join(migrationsDir, file), "utf8");
    sqlite.transaction(() => sqlite.exec(sql))();
  }

  const statement = (sql: string, params: Param[]): Statement => ({
    sql,
    params,
    bind: (...next) => statement(sql, next),
    all: async () => ({ results: sqlite.query(sql).all(...params), success: true, meta: {} }),
    raw: async () => sqlite.query(sql).values(...params),
    run: async () => {
      sqlite.query(sql).run(...params);
      return { results: [], success: true, meta: {} };
    },
  });

  // Like D1's `batch`: the statements run in order, and all of them or none of them take effect.
  const batch = async (statements: Statement[]) => {
    sqlite.exec("BEGIN");
    try {
      const results = statements.map((next) => ({
        results: sqlite.query(next.sql).all(...next.params),
        success: true,
        meta: {},
      }));
      sqlite.exec("COMMIT");
      return results;
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw error;
    }
  };

  // Only what the routes use through Drizzle.
  return { prepare: (sql: string) => statement(sql, []), batch } as unknown as D1Database;
}
