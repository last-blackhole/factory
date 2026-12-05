// Checks that the lines changed against a base commit are covered by tests.
//
//   bun scripts/diff-coverage.ts [--base <ref>] [--threshold <percent>]
//
// 1. Runs `bun test --coverage` in every workspace project that has a "test" script.
// 2. Collects the lines added or changed since the merge base with <ref>
//    (uncommitted and untracked files included, so it also works before committing).
// 3. Fails when fewer than <percent> % of those lines are covered.
//
// Only lines that the coverage report marks as executable are counted. A changed
// file that no test loads is not in the report at all, so every added line of
// code in it counts as uncovered.

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";

const SOURCE_ROOTS = ["apps/", "packages/"];
const SOURCE_FILE = /\.(ts|tsx)$/;
const EXCLUDED_FILE = /(\.(test|spec)\.tsx?|\.d\.ts|\.config\.ts)$/;
// Code generated from the OpenAPI document (`bun run generate:api`, ADR 0044). Its source,
// apps/api/src/routes.ts, is measured instead.
const GENERATED_DIR = "/src/generated/";

type LineHits = Map<number, number>;

const { values } = parseArgs({
  options: {
    base: { type: "string", default: "main" },
    threshold: { type: "string", default: "80" },
  },
});
const base = values.base;
const threshold = Number(values.threshold);
if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100) {
  console.error(`Invalid --threshold: ${values.threshold}`);
  process.exit(2);
}

const root = git(["rev-parse", "--show-toplevel"], process.cwd()).trim();

function git(args: string[], cwd: string): string {
  const result = Bun.spawnSync(["git", ...args], { cwd, stderr: "inherit" });
  if (result.exitCode !== 0) {
    console.error(`git ${args.join(" ")} failed`);
    process.exit(2);
  }
  return result.stdout.toString();
}

function isMeasured(file: string): boolean {
  return (
    SOURCE_ROOTS.some((dir) => file.startsWith(dir)) &&
    SOURCE_FILE.test(file) &&
    !EXCLUDED_FILE.test(file) &&
    !file.includes(GENERATED_DIR)
  );
}

/** Lines added or changed since the merge base, by file (paths relative to the repo root). */
// fallow-ignore-next-line complexity
function changedLines(): Map<string, number[]> {
  const changed = new Map<string, number[]>();

  const diff = git(
    [
      "diff",
      "--merge-base",
      base,
      "--unified=0",
      "--no-color",
      "--no-ext-diff",
      "--no-renames",
      "--diff-filter=AM",
      "--src-prefix=a/",
      "--dst-prefix=b/",
    ],
    root,
  );
  let lines: number[] | undefined;
  for (const row of diff.split("\n")) {
    if (row.startsWith("+++ ")) {
      const file = row.slice("+++ b/".length);
      lines = undefined;
      if (isMeasured(file)) {
        lines = [];
        changed.set(file, lines);
      }
      continue;
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(row);
    if (hunk && lines) {
      const start = Number(hunk[1]);
      const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
      for (let i = 0; i < count; i++) lines.push(start + i);
    }
  }

  // Untracked files are not part of `git diff`: treat every line as added.
  const untracked = git(["ls-files", "--others", "--exclude-standard", "-z"], root);
  for (const file of untracked.split("\0")) {
    if (!file || !isMeasured(file)) continue;
    const count = readFileSync(join(root, file), "utf8").split("\n").length;
    changed.set(
      file,
      Array.from({ length: count }, (_, i) => i + 1),
    );
  }

  return changed;
}

/** Directories of the workspace projects that have a "test" script. */
// fallow-ignore-next-line complexity
function testProjects(): string[] {
  const rootPackage = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
    workspaces?: string[];
  };
  const projects: string[] = [];
  for (const pattern of rootPackage.workspaces ?? []) {
    for (const file of new Bun.Glob(`${pattern}/package.json`).scanSync({ cwd: root })) {
      const pkg = JSON.parse(readFileSync(join(root, file), "utf8")) as {
        scripts?: Record<string, string>;
      };
      if (pkg.scripts?.["test"]) projects.push(dirname(file));
    }
  }
  return projects.sort();
}

/** Runs the tests of one project with coverage and merges the result into `coverage`. */
// fallow-ignore-next-line complexity
function collectCoverage(project: string, coverage: Map<string, LineHits>): void {
  const cwd = join(root, project);
  const out = mkdtempSync(join(tmpdir(), "diff-coverage-"));
  try {
    console.log(`\n> ${project}: bun test --coverage`);
    const result = Bun.spawnSync(
      [process.execPath, "test", "--coverage", "--coverage-reporter=lcov", `--coverage-dir=${out}`],
      { cwd, stdout: "inherit", stderr: "inherit" },
    );
    if (result.exitCode !== 0) {
      console.error(`Tests failed in ${project}`);
      process.exit(1);
    }

    let hits: LineHits | undefined;
    for (const row of readFileSync(join(out, "lcov.info"), "utf8").split("\n")) {
      if (row.startsWith("SF:")) {
        // Paths in the report are relative to the directory the tests ran in.
        const file = relative(root, resolve(cwd, row.slice(3)));
        hits = coverage.get(file) ?? new Map();
        coverage.set(file, hits);
      } else if (row.startsWith("DA:") && hits) {
        const [line, count] = row.slice(3).split(",").map(Number);
        if (line === undefined || count === undefined) continue;
        hits.set(line, Math.max(hits.get(line) ?? 0, count));
      }
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

/** Lines of code in a file that no test loads (blank lines and comments left out). */
function codeLines(file: string, lines: number[]): number[] {
  const source = readFileSync(join(root, file), "utf8");
  // A file that compiles to nothing (types only) has nothing to cover.
  const loader = file.endsWith(".tsx") ? "tsx" : "ts";
  if (new Bun.Transpiler({ loader }).transformSync(source).trim() === "") return [];
  const rows = source.split("\n");
  return lines.filter((line) => {
    const text = rows[line - 1]?.trim() ?? "";
    return text !== "" && !/^(\/\/|\/\*|\*)/.test(text);
  });
}

// fallow-ignore-next-line complexity
function ranges(lines: number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const start = lines[i];
    while (lines[i + 1] === (lines[i] ?? 0) + 1) i++;
    const end = lines[i];
    parts.push(start === end ? `${start}` : `${start}-${end}`);
  }
  return parts.join(", ");
}

const changed = changedLines();
if (changed.size === 0) {
  console.log(`No source lines changed against ${base}. Nothing to check.`);
  process.exit(0);
}

const coverage = new Map<string, LineHits>();
for (const project of testProjects()) collectCoverage(project, coverage);

let total = 0;
let covered = 0;
const report: { file: string; covered: number; total: number; uncovered: number[] }[] = [];
for (const [file, lines] of [...changed].sort(([a], [b]) => a.localeCompare(b))) {
  const hits = coverage.get(file);
  const measured = hits ? lines.filter((line) => hits.has(line)) : codeLines(file, lines);
  if (measured.length === 0) continue;
  const uncovered = measured.filter((line) => (hits?.get(line) ?? 0) === 0);
  total += measured.length;
  covered += measured.length - uncovered.length;
  report.push({
    file,
    covered: measured.length - uncovered.length,
    total: measured.length,
    uncovered,
  });
}

const percent = total === 0 ? 100 : (covered / total) * 100;
const passed = percent >= threshold;

const summary = [
  `## Diff coverage: ${percent.toFixed(1)} % (${covered}/${total} lines, required ${threshold} %) ${passed ? "✅" : "❌"}`,
  "",
  "| File | Covered | Uncovered lines |",
  "|---|---|---|",
  ...report.map(
    (row) =>
      `| ${row.file} | ${row.covered}/${row.total} | ${row.uncovered.length ? ranges(row.uncovered) : "-"} |`,
  ),
  "",
].join("\n");

console.log(`\n${summary}`);
const stepSummary = process.env["GITHUB_STEP_SUMMARY"];
if (stepSummary) await Bun.write(stepSummary, summary);

if (!passed) {
  console.error(`Diff coverage ${percent.toFixed(1)} % is below ${threshold} %.`);
  process.exit(1);
}
