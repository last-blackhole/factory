import * as z from "zod";
import { initiativeStatuses } from "./initiative.ts";
import { locales } from "./locale.ts";
import { observerKinds } from "./signal.ts";

// The contract of the handoff MCP server (ADR 0038): the tools a coding agent
// calls to receive a decision and to return the result.
//
// This is the single source for both the tool reference in the developer docs
// (generated from it, ADR 0048) and the MCP server, which registers its tools
// from it. Only the tools marked `available` are served.

/** The short, human-readable ID of a decision, e.g. `LB-42`. */
export const decisionRefSchema = z
  .string()
  .regex(/^LB-\d+$/)
  .meta({ description: "決定の ID。例: LB-42" });

// "Do not build" is never handed to a factory (ADR 0031). Removing something
// that was already released is handed over as `remove` (ADR 0036).
export const handoffConclusions = ["build", "reuse", "merge", "trial", "remove"] as const;
export type HandoffConclusion = (typeof handoffConclusions)[number];

export const handoffConclusionSchema = z.enum(handoffConclusions).meta({
  description:
    "決定の結論。build: 作る、reuse: 既存を活かす、merge: 統合する、trial: 小さく試す、remove: リリース済みのものを消す",
});

const decisionSummarySchema = z.object({
  id: decisionRefSchema,
  conclusion: handoffConclusionSchema,
  subject: z.string().meta({ description: "何についての決定か。施策の題名" }),
  status: z.enum(initiativeStatuses).meta({
    description: "施策の状態。agreed: 合意。合意していない施策の決定は返らない",
  }),
  rank: z.int().min(1).meta({ description: "順位。1 が最も優先。選んだ案の RICE の点数が高い順" }),
});

const foundSignalSchema = z.object({
  kind: z.enum(observerKinds).meta({
    description:
      "声の種類。deal: 商談、interview: インタビュー、inquiry: 問い合わせ、usage: 利用データ、competitor: 競合の動き、survey: アンケート",
  }),
  quote: z.string().meta({ description: "声の引用。元の文のまま" }),
  sourceLocation: z.string().meta({ description: "出典。元の場所の URL や ID" }),
  sourcePosition: z.string().meta({ description: "出典の中の位置。例: 3 件目" }),
  fetchedAt: z.iso.datetime().meta({ description: "取得した日時" }),
});

const toolLocaleSchema = z
  .enum(locales)
  .default("ja")
  .meta({ description: "返す文章の言語。ja か en。省くと ja" });

// A link that a coding agent returns. It is stored and later shown as a link, so only http and
// https are taken: a `javascript:` URL must never get in.
const linkSchema = z.url({ protocol: /^https?$/ });

// Upper bounds on what one report can carry, so that a single call cannot store without limit.
// The bound on the lists is checked in `requireWhatTheOutcomeNeeds`.
const MAX_REPORT_ITEMS = 50;
const MAX_REPORT_TEXT = 2000;

const metricSchema = z.object({
  name: z.string().min(1).max(200).meta({ description: "計測した行動イベントや指標の名前" }),
  value: z.number().meta({ description: "計測値" }),
});

// What `report_result` must carry for each outcome. It is checked where the input is parsed, so
// that a result that says "completed" with no pull request is never stored.
function requireWhatTheOutcomeNeeds(
  input: {
    outcome: "completed" | "abandoned";
    pullRequests?: string[] | undefined;
    evidence?: string[] | undefined;
    metrics?: unknown[] | undefined;
    snapshots?: string[] | undefined;
    abandonedReason?: string | undefined;
  },
  context: z.core.$RefinementCtx,
): void {
  for (const list of ["pullRequests", "evidence", "metrics", "snapshots"] as const) {
    if ((input[list] ?? []).length > MAX_REPORT_ITEMS) {
      context.addIssue({
        code: "custom",
        path: [list],
        message: `${list} は ${MAX_REPORT_ITEMS} 件までです`,
      });
    }
  }
  if (input.outcome === "completed") {
    if ((input.pullRequests ?? []).length === 0) {
      context.addIssue({
        code: "custom",
        path: ["pullRequests"],
        message: "outcome が completed のときは、pullRequests に 1 件以上の URL が必要です",
      });
    }
    if (input.abandonedReason !== undefined) {
      context.addIssue({
        code: "custom",
        path: ["abandonedReason"],
        message: "abandonedReason は、outcome が abandoned のときだけ付けられます",
      });
    }
  } else if ((input.abandonedReason ?? "").trim() === "") {
    context.addIssue({
      code: "custom",
      path: ["abandonedReason"],
      message: "outcome が abandoned のときは、abandonedReason が必要です",
    });
  }
}

export const mcpToolAccess = ["read", "write"] as const;
export type McpToolAccess = (typeof mcpToolAccess)[number];

// A result as `list_results` returns it: what `report_result` took, with when it came in.
const reportedResultSchema = z.object({
  decisionId: decisionRefSchema,
  outcome: z
    .enum(["completed", "abandoned"])
    .meta({ description: "completed: PR を出した、abandoned: 途中でやめた" }),
  pullRequests: z.array(z.string()).meta({ description: "出した PR の URL" }),
  evidence: z.array(z.string()).meta({ description: "検証の証拠の URL。CI の実行結果など" }),
  metrics: z.array(metricSchema).meta({ description: "計測値の一覧" }),
  costUsd: z
    .number()
    .nullable()
    .meta({ description: "使った費用(米ドル)。返さなかったときは null" }),
  snapshots: z
    .array(z.string())
    .meta({ description: "プロトタイプのスナップショット(スクリーンショットや HTML)の URL" }),
  abandonedReason: z
    .string()
    .nullable()
    .meta({ description: "やめた理由。outcome が completed のときは null" }),
  reportedAt: z.iso.datetime().meta({ description: "受け取った日時" }),
});

// What `get_decision` returns besides the prompt, for code that needs the exact values.
const measurementSchema = z.object({
  event: z.string().meta({
    description: "計測する行動イベントの名前。翻訳しない。計測を実装するときは、この名前で送る",
  }),
  threshold: z.string().meta({ description: "成功の閾値" }),
  judgedOn: z.iso.date().meta({ description: "判定する日(YYYY-MM-DD)" }),
});

export type McpTool = {
  /** The name the coding agent calls. */
  name: string;
  /** What the tool does, in one or two sentences. Shown to the coding agent. */
  description: string;
  /** Whether the tool only reads, or also writes to Last Blackhole. */
  access: McpToolAccess;
  /** Whether the tool needs a workspace API key (ADR 0050). The handler is given the workspace. */
  needsApiKey: boolean;
  /** False while the MCP server does not serve the tool yet. */
  available: boolean;
  input: z.ZodObject;
  output: z.ZodObject;
};

export const mcpTools = [
  {
    name: "list_decisions",
    description: "合意した決定の一覧を返す。「作らない」と決めた施策は含まない。",
    access: "read",
    needsApiKey: false,
    available: true,
    input: z.object({ locale: toolLocaleSchema }),
    output: z.object({
      decisions: z.array(decisionSummarySchema).meta({ description: "合意した決定。順位の高い順" }),
    }),
  },
  {
    name: "get_decision",
    description:
      "決定 1 件を、プロンプトの形で返す。プロンプトには、結論と理由、変える行動、根拠の引用、測り方、任せ方の段階と予算の上限、結果の返し方が入る。測り方は、コードで使えるように値でも返す。",
    access: "read",
    needsApiKey: false,
    available: true,
    input: z.object({
      id: decisionRefSchema,
      locale: z.enum(locales).default("ja").meta({
        description:
          "measurement の閾値の言語。ja か en。省くと ja。プロンプトは、決めたときの言語のまま",
      }),
    }),
    output: z.object({
      id: decisionRefSchema,
      conclusion: handoffConclusionSchema,
      prompt: z.string().meta({
        description: "決定をまとめたプロンプト。Decision room の「コピー」ボタンと同じ中身",
      }),
      measurement: measurementSchema.nullable().meta({
        description: "測り方。プロンプトの「測り方」と同じ値。施策に測り方がないときは null",
      }),
    }),
  },
  {
    name: "search_signals",
    description:
      "根拠になった声を探す。実装の途中で、本当にそう言っているかを確かめるために使う。decisionId だけを渡すと、その決定の根拠の声をすべて返す。",
    access: "read",
    needsApiKey: false,
    available: true,
    input: z
      .object({
        query: z.string().min(1).optional().meta({
          description:
            "探す言葉。引用にこの言葉を含む声を返す。大文字と小文字は区別しない。省くときは decisionId が必要",
        }),
        decisionId: decisionRefSchema
          .optional()
          .meta({ description: "指定すると、その決定の根拠になった声だけを探す" }),
        locale: toolLocaleSchema,
      })
      .refine((input) => input.query !== undefined || input.decisionId !== undefined, {
        error: "query か decisionId の少なくとも一方が必要です",
        path: ["query"],
      }),
    output: z.object({
      signals: z
        .array(foundSignalSchema)
        .meta({ description: "見つかった声。新しい順に、最大 20 件" }),
    }),
  },
  {
    name: "report_result",
    description:
      "実装の結果を返す。PR を出したとき、または途中でやめたときに呼ぶ。結果は決定に付けて保存される。",
    access: "write",
    needsApiKey: true,
    available: true,
    input: z
      .object({
        decisionId: decisionRefSchema,
        outcome: z
          .enum(["completed", "abandoned"])
          .meta({ description: "completed: PR を出した、abandoned: 途中でやめた" }),
        pullRequests: z
          .array(linkSchema)
          .optional()
          .meta({ description: "出した PR の URL。outcome が completed のとき、1 件以上が必要" }),
        evidence: z
          .array(linkSchema)
          .optional()
          .meta({ description: "検証の証拠の URL。CI の実行結果など" }),
        metrics: z.array(metricSchema).optional().meta({ description: "計測値の一覧" }),
        costUsd: z.number().min(0).optional().meta({ description: "使った費用(米ドル)" }),
        snapshots: z
          .array(linkSchema)
          .optional()
          .meta({ description: "プロトタイプのスナップショット(スクリーンショットや HTML)の URL" }),
        abandonedReason: z.string().max(MAX_REPORT_TEXT).optional().meta({
          description:
            "やめた理由。outcome が abandoned のとき必須で、空にできない。completed のときは付けられない",
        }),
      })
      .superRefine(requireWhatTheOutcomeNeeds),
    output: z.object({
      ok: z.literal(true),
    }),
  },
  {
    name: "list_results",
    description:
      "自分のワークスペースが report_result で返した結果を、新しい順に返す。作業を再開するときや、結果が保存されたかを確かめるときに使う。",
    access: "read",
    needsApiKey: true,
    available: true,
    input: z.object({
      decisionId: decisionRefSchema
        .optional()
        .meta({ description: "指定すると、その決定の結果だけを返す" }),
    }),
    output: z.object({
      results: z.array(reportedResultSchema).meta({
        description: "返した結果。新しい順に、最大 50 件。ほかのワークスペースの結果は含まない",
      }),
    }),
  },
] as const satisfies readonly McpTool[];

export type McpToolName = (typeof mcpTools)[number]["name"];

/** The number in a short ID, or null when the text is not one: `LB-42` -> 42. */
export function parseDecisionRef(ref: string): number | null {
  const match = /^LB-(\d+)$/.exec(ref);
  return match?.[1] === undefined ? null : Number(match[1]);
}
