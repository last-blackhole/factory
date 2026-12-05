// Issues an API key for a workspace of the handoff MCP server (ADR 0050):
// `bun run mcp:issue-key <workspace>`.
//
// This touches no database. It prints the key once, and the statement that registers its hash.
// Run the statement against the database that serves the MCP endpoint. Keys of production and
// of previews are separate, because their databases are.
import { issueKey } from "../src/mcp-auth.ts";

const localDatabaseId = "00000000-0000-4000-8000-000000000000";

/** The lines to print for one workspace. Throws when the name is not allowed. */
export async function issueKeyLines(workspace: string | undefined, now: Date): Promise<string[]> {
  if (workspace === undefined) throw new Error("使い方: bun run mcp:issue-key <workspace>");
  const { key, statement } = await issueKey(workspace, now);
  return [
    `API キー(いまだけ表示します。保存し、リポジトリや Issue には書かないでください): ${key}`,
    "",
    "登録する SQL(ハッシュだけが入っています):",
    statement,
    "",
    "手元の D1 に登録するには、開発サーバー(bun run dev)を起動したまま、apps/web で次を実行します:",
    `./cf-node.sh d1 raw ${localDatabaseId} --local --sql "${statement}"`,
  ];
}

if (import.meta.main) {
  try {
    console.log((await issueKeyLines(process.argv[2], new Date())).join("\n"));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
