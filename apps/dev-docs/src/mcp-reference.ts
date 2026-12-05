// Renders the MCP tool reference page from the tool definitions (ADR 0048).
// The page is generated on every build and never committed, so it cannot
// drift from the definitions.
import type { Locale, McpTool } from "@kfc/shared";
import * as z from "zod";
import { englishDescriptions } from "./mcp-reference-en.ts";

type JsonSchema = {
  /** An array for a nullable scalar: `["number", "null"]`. */
  type?: string | string[];
  /** A nullable object: the object, and `{ type: "null" }`. */
  anyOf?: JsonSchema[];
  description?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  enum?: unknown[];
  const?: unknown;
  format?: string;
  pattern?: string;
};

export type FieldRow = {
  /** Dotted path from the root, with `[]` after arrays: `decisions[].id`. */
  path: string;
  type: string;
  required: boolean;
  description: string;
};

/** The words of the page that do not come from the tool definitions. */
type PageText = {
  title: string;
  description: string;
  generatedFrom: string;
  draftWarning: string;
  tool: string;
  access: string;
  accessLabels: Record<McpTool["access"], string>;
  apiKey: string;
  apiKeyRequired: string;
  apiKeyNotRequired: string;
  availability: string;
  available: string;
  notBuilt: string;
  summary: string;
  input: string;
  output: string;
  field: string;
  type: string;
  requirement: string;
  fieldDescription: string;
  required: string;
  optional: string;
  noFields: string;
};

const pageText: Record<Locale, PageText> = {
  ja: {
    title: "MCP のツール",
    description: "Last Blackhole の MCP サーバーが公開するツールの、入力と出力。",
    generatedFrom:
      "このページは、ツールの定義(`packages/shared/src/mcp-tools.ts`)から自動で生成しています。",
    draftWarning:
      "使えるのは、状態が「使える」のツールだけです。「未実装」のツールの形は案で、実装するときに変わることがあります。",
    tool: "ツール",
    access: "向き",
    accessLabels: { read: "読み取り", write: "書き込み" },
    apiKey: "API キー",
    apiKeyRequired: "必要",
    apiKeyNotRequired: "不要",
    availability: "状態",
    available: "使える",
    notBuilt: "未実装",
    summary: "内容",
    input: "入力",
    output: "出力",
    field: "項目",
    type: "型",
    requirement: "必須",
    fieldDescription: "説明",
    required: "必須",
    optional: "任意",
    noFields: "なし。",
  },
  en: {
    title: "MCP tools",
    description: "The input and output of the tools that the Last Blackhole MCP server exposes.",
    generatedFrom:
      "This page is generated from the tool definitions (`packages/shared/src/mcp-tools.ts`).",
    draftWarning:
      'Only the tools whose status is "Available" can be called. The shape of a "Not built" tool is a draft and can change when it is built.',
    tool: "Tool",
    access: "Access",
    accessLabels: { read: "Read", write: "Write" },
    apiKey: "API key",
    apiKeyRequired: "Required",
    apiKeyNotRequired: "Not required",
    availability: "Status",
    available: "Available",
    notBuilt: "Not built",
    summary: "What it does",
    input: "Input",
    output: "Output",
    field: "Field",
    type: "Type",
    requirement: "Required",
    fieldDescription: "Description",
    required: "Required",
    optional: "Optional",
    noFields: "None.",
  },
};

/**
 * Where the page of a language goes, from the project root. Japanese is the
 * default locale of the site, so it sits at the content root (blume.config.ts).
 */
export function referencePath(locale: Locale): string {
  return locale === "ja" ? "content/mcp-tools.mdx" : `content/${locale}/mcp-tools.mdx`;
}

/** Turns a description from the tool definitions into the page's language. */
type Describe = (text: string) => string;

/**
 * The definitions are written in Japanese. English comes from `english`, and
 * every description without an entry is added to `missing`.
 */
function describeIn(
  locale: Locale,
  english: Readonly<Record<string, string>>,
  missing: Set<string>,
): Describe {
  if (locale === "ja") return (text) => text;
  return (text) => {
    if (text === "") return text;
    const translated = english[text];
    if (translated === undefined) missing.add(text);
    return translated ?? text;
  };
}

const availabilityLabel = (tool: McpTool, text: PageText) =>
  tool.available ? text.available : text.notBuilt;

const apiKeyLabel = (tool: McpTool, text: PageText) =>
  tool.needsApiKey ? text.apiKeyRequired : text.apiKeyNotRequired;

function typeLabel(schema: JsonSchema): string {
  if (schema.anyOf) return schema.anyOf.map(typeLabel).join(" | ");
  if (Array.isArray(schema.type)) return schema.type.join(" | ");
  if (schema.const !== undefined) return JSON.stringify(schema.const);
  if (schema.enum) return schema.enum.map((value) => JSON.stringify(value)).join(" | ");
  if (schema.type === "array") return `${typeLabel(schema.items ?? {})}[]`;
  if (schema.format) return `${schema.type ?? "string"} (${schema.format})`;
  return schema.type ?? "unknown";
}

function jsonFieldRows(schema: JsonSchema, prefix = ""): FieldRow[] {
  const required = new Set(schema.required);
  return Object.entries(schema.properties ?? {}).flatMap(([name, field]) => {
    const path = `${prefix}${name}`;
    const row: FieldRow = {
      path,
      type: typeLabel(field),
      required: required.has(name),
      description: field.description ?? "",
    };
    // The fields of an object are listed under it, also when the object can be null.
    const object =
      field.type === "object" ? field : field.anyOf?.find((part) => part.type === "object");
    if (object) return [row, ...jsonFieldRows(object, `${path}.`)];
    if (field.type === "array" && field.items?.type === "object") {
      return [row, ...jsonFieldRows(field.items, `${path}[].`)];
    }
    return [row];
  });
}

/** Flattens an object schema into one row per field, nested fields included. */
export function fieldRows(schema: z.ZodObject): FieldRow[] {
  // The tool schemas only use the subset of JSON Schema that JsonSchema names.
  return jsonFieldRows(z.toJSONSchema(schema) as JsonSchema);
}

// MDX reads `{` and `<` as the start of an expression or a tag, and `|` ends
// a table cell.
const escapeCell = (text: string) => text.replaceAll(/[{}<>|]/g, (char) => `\\${char}`);

function fieldTable(schema: z.ZodObject, text: PageText, describe: Describe): string {
  const rows = fieldRows(schema);
  if (rows.length === 0) return text.noFields;
  return [
    `| ${text.field} | ${text.type} | ${text.requirement} | ${text.fieldDescription} |`,
    "| --- | --- | --- | --- |",
    ...rows.map(
      (row) =>
        `| \`${row.path}\` | \`${row.type.replaceAll("|", "\\|")}\` | ${row.required ? text.required : text.optional} | ${escapeCell(describe(row.description))} |`,
    ),
  ].join("\n");
}

function toolSection(tool: McpTool, text: PageText, describe: Describe): string {
  return [
    `## \`${tool.name}\``,
    escapeCell(describe(tool.description)),
    `- ${text.access}: ${text.accessLabels[tool.access]}\n- ${text.apiKey}: ${apiKeyLabel(tool, text)}\n- ${text.availability}: ${availabilityLabel(tool, text)}`,
    `### ${text.input}`,
    fieldTable(tool.input, text, describe),
    `### ${text.output}`,
    fieldTable(tool.output, text, describe),
  ].join("\n\n");
}

/**
 * Renders the page in one language. Throws when a description has no English,
 * naming every one that is missing.
 */
export function renderMcpReference(
  tools: readonly McpTool[],
  locale: Locale,
  english: Readonly<Record<string, string>> = englishDescriptions,
): string {
  const text = pageText[locale];
  const missing = new Set<string>();
  const describe = describeIn(locale, english, missing);
  const page = [
    `---
title: ${text.title}
description: ${text.description}
sidebar:
  order: 4
---`,
    text.generatedFrom,
    `:::warning
${text.draftWarning}
:::`,
    `| ${text.tool} | ${text.access} | ${text.apiKey} | ${text.availability} | ${text.summary} |\n| --- | --- | --- | --- | --- |\n` +
      tools
        .map(
          (tool) =>
            `| [\`${tool.name}\`](#${tool.name}) | ${text.accessLabels[tool.access]} | ${apiKeyLabel(tool, text)} | ${availabilityLabel(tool, text)} | ${escapeCell(describe(tool.description))} |`,
        )
        .join("\n"),
    ...tools.map((tool) => toolSection(tool, text, describe)),
    "",
  ].join("\n\n");
  if (missing.size > 0) {
    throw new Error(
      `Add English for these descriptions to src/mcp-reference-en.ts:\n${[...missing].map((entry) => `- ${entry}`).join("\n")}`,
    );
  }
  return page;
}
