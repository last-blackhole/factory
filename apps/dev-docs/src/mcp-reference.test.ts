import { describe, expect, test } from "bun:test";
import { type McpTool, mcpTools } from "@kfc/shared";
import * as z from "zod";
import { englishDescriptions } from "./mcp-reference-en.ts";
import { fieldRows, referencePath, renderMcpReference } from "./mcp-reference.ts";

const sampleTool: McpTool = {
  name: "sample_tool",
  description: "サンプルのツール。",
  access: "write",
  needsApiKey: true,
  available: false,
  input: z.object({
    id: z.string().meta({ description: "ID" }),
    note: z.string().optional().meta({ description: "メモ {任意} <b>" }),
    items: z
      .array(z.object({ kind: z.enum(["a", "b"]).meta({ description: "種類" }) }))
      .meta({ description: "項目" }),
  }),
  output: z.object({ ok: z.literal(true) }),
};

const noInputTool: McpTool = { ...sampleTool, input: z.object({}) };

const sampleEnglish = {
  "サンプルのツール。": "A sample tool.",
  ID: "The ID",
  "メモ {任意} <b>": "A note {optional} <b>",
  項目: "The items",
  種類: "The kind",
};

/** Every description of a schema, nested fields included. */
function descriptionsOf(schema: z.ZodObject): string[] {
  return fieldRows(schema)
    .map((row) => row.description)
    .filter((description) => description !== "");
}

describe("fieldRows", () => {
  test("lists nested fields with their path, type, and whether they are required", () => {
    expect(fieldRows(sampleTool.input)).toEqual([
      { path: "id", type: "string", required: true, description: "ID" },
      { path: "note", type: "string", required: false, description: "メモ {任意} <b>" },
      { path: "items", type: "object[]", required: true, description: "項目" },
      { path: "items[].kind", type: '"a" | "b"', required: true, description: "種類" },
    ]);
  });
});

const nullableSchema = z.object({
  cost: z.number().nullable().meta({ description: "費用" }),
  measurement: z
    .object({ event: z.string().meta({ description: "イベント" }) })
    .nullable()
    .meta({ description: "測り方" }),
});

describe("fieldRows with nullable fields", () => {
  test("labels a nullable field with null, and lists the fields of a nullable object", () => {
    expect(fieldRows(nullableSchema)).toEqual([
      { path: "cost", type: "number | null", required: true, description: "費用" },
      { path: "measurement", type: "object | null", required: true, description: "測り方" },
      { path: "measurement.event", type: "string", required: true, description: "イベント" },
    ]);
  });
});

describe("renderMcpReference", () => {
  const page = renderMcpReference([sampleTool], "ja");

  test("starts with the frontmatter that places the page in the sidebar", () => {
    expect(page.startsWith("---\ntitle: MCP のツール\n")).toBe(true);
  });

  test("has a section for the tool, with its direction, input, and output", () => {
    expect(page).toContain("## `sample_tool`");
    expect(page).toContain("- 向き: 書き込み\n- API キー: 必要\n- 状態: 未実装");
    expect(page).toContain("| `id` | `string` | 必須 | ID |");
    expect(page).toContain("| `ok` | `true` | 必須 |  |");
  });

  test("escapes the characters that MDX and tables would misread", () => {
    expect(page).toContain("| `note` | `string` | 任意 | メモ \\{任意\\} \\<b\\> |");
    expect(page).toContain('| `items[].kind` | `"a" \\| "b"` | 必須 | 種類 |');
  });

  test("says that a tool without input takes none", () => {
    const noInput = renderMcpReference([noInputTool], "ja");
    expect(noInput).toContain("### 入力\n\nなし。");
  });

  test("documents every tool of the contract", () => {
    for (const locale of ["ja", "en"] as const) {
      const reference = renderMcpReference(mcpTools, locale);
      for (const tool of mcpTools) {
        expect(reference).toContain(`## \`${tool.name}\``);
      }
    }
  });
});

describe("renderMcpReference in English", () => {
  const page = renderMcpReference([sampleTool], "en", sampleEnglish);

  test("writes the page's own words in English", () => {
    expect(page.startsWith("---\ntitle: MCP tools\n")).toBe(true);
    expect(page).toContain("- Access: Write\n- API key: Required");
    expect(page).toContain("### Input");
    expect(renderMcpReference([noInputTool], "en", sampleEnglish)).toContain("### Input\n\nNone.");
  });

  test("replaces each description with its English, escaped", () => {
    expect(page).toContain(
      "| [`sample_tool`](#sample_tool) | Write | Required | Not built | A sample tool. |",
    );
    expect(page).toContain("| `id` | `string` | Required | The ID |");
    expect(page).toContain("| `note` | `string` | Optional | A note \\{optional\\} \\<b\\> |");
    expect(page).not.toMatch(/[ぁ-んァ-ヶ一-龠]/);
  });

  test("names every description that has no English, instead of shipping Japanese", () => {
    expect(() => renderMcpReference([sampleTool], "en", { ID: "The ID" })).toThrow(
      /mcp-reference-en\.ts:\n- サンプルのツール。\n- メモ \{任意\} <b>\n- 項目\n- 種類$/,
    );
  });

  test("has no entry that the tool definitions stopped using", () => {
    const used = new Set(
      mcpTools.flatMap((tool) => [
        tool.description,
        ...descriptionsOf(tool.input),
        ...descriptionsOf(tool.output),
      ]),
    );
    expect(Object.keys(englishDescriptions).filter((text) => !used.has(text))).toEqual([]);
  });
});

describe("referencePath", () => {
  test("puts Japanese at the content root and English in its locale folder", () => {
    expect(referencePath("ja")).toBe("content/mcp-tools.mdx");
    expect(referencePath("en")).toBe("content/en/mcp-tools.mdx");
  });
});

describe("mcpTools", () => {
  test("has the tools of ADR 0038 and list_results, each with a unique name", () => {
    expect(mcpTools.map((tool) => tool.name)).toEqual([
      "list_decisions",
      "get_decision",
      "search_signals",
      "report_result",
      "list_results",
    ]);
  });

  test("marks the tools that the server serves as available", () => {
    expect(mcpTools.filter((tool) => tool.available).map((tool) => tool.name)).toEqual([
      "list_decisions",
      "get_decision",
      "search_signals",
      "report_result",
      "list_results",
    ]);
    expect(renderMcpReference(mcpTools, "ja")).toContain(
      "| [`list_decisions`](#list_decisions) | 読み取り | 不要 | 使える |",
    );
  });

  test("only report_result writes", () => {
    expect(mcpTools.filter((tool) => tool.access === "write").map((tool) => tool.name)).toEqual([
      "report_result",
    ]);
  });

  test("only report_result and list_results need an API key", () => {
    expect(mcpTools.filter((tool) => tool.needsApiKey).map((tool) => tool.name)).toEqual([
      "report_result",
      "list_results",
    ]);
  });

  test("lets search_signals leave out the query only when a decision is given", () => {
    const searchSignals = mcpTools[2];
    expect(searchSignals.input.safeParse({ decisionId: "LB-1" }).success).toBe(true);
    expect(searchSignals.input.safeParse({ query: "承認" }).success).toBe(true);
    expect(searchSignals.input.safeParse({}).success).toBe(false);
  });

  test("accepts a result that reports a pull request", () => {
    const reportResult = mcpTools[3];
    const parsed = reportResult.input.safeParse({
      decisionId: "LB-42",
      outcome: "completed",
      pullRequests: ["https://github.com/example/repo/pull/1"],
    });
    expect(parsed.success).toBe(true);
  });

  test("rejects a result that does not fit its outcome", () => {
    const reportResult = mcpTools[3];
    const base = { decisionId: "LB-42" };
    const pr = ["https://github.com/example/repo/pull/1"];
    const rejected = [
      { ...base, outcome: "completed" },
      { ...base, outcome: "completed", pullRequests: [] },
      { ...base, outcome: "completed", pullRequests: pr, abandonedReason: "x" },
      { ...base, outcome: "abandoned" },
      { ...base, outcome: "abandoned", abandonedReason: "  " },
    ];
    for (const input of rejected) expect(reportResult.input.safeParse(input).success).toBe(false);
    expect(
      reportResult.input.safeParse({ ...base, outcome: "abandoned", abandonedReason: "x" }).success,
    ).toBe(true);
  });

  test("rejects a decision ID that is not in the LB-<number> form", () => {
    const getDecision = mcpTools[1];
    expect(getDecision.input.safeParse({ id: "42" }).success).toBe(false);
  });
});
