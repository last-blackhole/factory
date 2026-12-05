// The shape the viewer draws. A placeholder until the objects and relations come from D1 (ADR 0028).

// Who works with the object: the person using the product, the person running it, or nobody (the system).
export type Actor = "user" | "admin" | "auto";

type OntologyField = {
  name: string;
  // Shown in the standard detail level. The full level shows every field.
  key: boolean;
};

export type OntologyObject = {
  id: string;
  name: string;
  sub: string;
  group: string;
  actor: Actor;
  fields: OntologyField[];
};

export type OntologyRelation = {
  from: string;
  to: string;
  label: string;
  fromCard: string;
  toCard: string;
};

export type OntologyData = {
  groups: { id: string; name: string }[];
  objects: OntologyObject[];
  relations: OntologyRelation[];
};

// A field: its name, and whether the standard detail level shows it.
const f = (name: string, key = false): OntologyField => ({ name, key });

// Callwell, the made-up AI agent for insurance call centers that the demo and the pitch use.
// Every table and value is fictional. The four links the pitch's screens name (about, covered by,
// handled by, transferred to) keep their English names.
export const SAMPLE_ONTOLOGY: OntologyData = {
  groups: [
    { id: "platform", name: "基盤" },
    { id: "insurance", name: "保険" },
    { id: "calls", name: "通話" },
    { id: "knowhow", name: "誰が何を知っているか" },
    { id: "quality", name: "品質と履歴" },
  ],
  objects: [
    {
      id: "accounts",
      name: "アカウント",
      sub: "accounts",
      group: "platform",
      actor: "admin",
      fields: [f("id", true), f("name", true), f("plan", true), f("status"), f("renewal_date")],
    },
    {
      id: "users",
      name: "ユーザー",
      sub: "users",
      group: "platform",
      actor: "admin",
      fields: [f("id", true), f("name", true), f("email"), f("status"), f("last_seen_at")],
    },
    {
      id: "roles",
      name: "役割",
      sub: "roles",
      group: "platform",
      actor: "admin",
      fields: [f("id", true), f("name", true)],
    },
    {
      id: "role_permissions",
      name: "権限",
      sub: "role_permissions",
      group: "platform",
      actor: "admin",
      fields: [f("role_id", true), f("permission", true)],
    },
    {
      id: "memberships",
      name: "メンバーシップ",
      sub: "memberships",
      group: "platform",
      actor: "admin",
      fields: [
        f("user_id", true),
        f("account_id", true),
        f("role_id", true),
        f("team"),
        f("invited_at"),
      ],
    },
    {
      id: "customers",
      name: "加入者",
      sub: "customers",
      group: "insurance",
      actor: "user",
      fields: [f("id", true), f("account_id"), f("name", true), f("phone"), f("language")],
    },
    {
      id: "policies",
      name: "契約",
      sub: "policies",
      group: "insurance",
      actor: "user",
      fields: [
        f("id", true),
        f("account_id"),
        f("customer_id", true),
        f("policy_number", true),
        f("product"),
        f("status", true),
        f("start_date"),
        f("end_date"),
      ],
    },
    {
      id: "coverages",
      name: "補償",
      sub: "coverages",
      group: "insurance",
      actor: "user",
      fields: [
        f("id", true),
        f("policy_id", true),
        f("type", true),
        f("limit_usd"),
        f("deductible_usd", true),
      ],
    },
    {
      id: "claims",
      name: "保険金請求",
      sub: "claims",
      group: "insurance",
      actor: "user",
      fields: [
        f("id", true),
        f("policy_id", true),
        f("coverage_id"),
        f("claim_number", true),
        f("status", true),
        f("filed_at"),
        f("deductible_paid_usd", true),
        f("amount_paid_usd"),
      ],
    },
    {
      id: "calls",
      name: "通話",
      sub: "calls",
      group: "calls",
      actor: "user",
      fields: [
        f("id", true),
        f("account_id"),
        f("status", true),
        f("started_at"),
        f("ended_at"),
        f("intent_id"),
        f("about_type", true),
        f("about_id", true),
        f("handled_by_user_id", true),
        f("resolution", true),
      ],
    },
    {
      id: "participants",
      name: "参加者",
      sub: "participants",
      group: "calls",
      actor: "auto",
      fields: [
        f("id", true),
        f("call_id", true),
        f("kind", true),
        f("user_id"),
        f("customer_id"),
        f("joined_at"),
        f("left_at"),
      ],
    },
    {
      id: "turns",
      name: "発話",
      sub: "turns",
      group: "calls",
      actor: "auto",
      fields: [
        f("id", true),
        f("call_id", true),
        f("participant_id"),
        f("started_ms"),
        f("text", true),
      ],
    },
    {
      id: "transfers",
      name: "転送",
      sub: "transfers",
      group: "calls",
      actor: "user",
      fields: [
        f("id", true),
        f("call_id", true),
        f("from_user_id"),
        f("to_user_id", true),
        f("to_queue_id", true),
        f("reason", true),
        f("transferred_at"),
      ],
    },
    {
      id: "queues",
      name: "窓口",
      sub: "queues",
      group: "calls",
      actor: "admin",
      fields: [
        f("id", true),
        f("account_id"),
        f("name", true),
        f("required_license"),
        f("avg_wait_sec"),
      ],
    },
    {
      id: "intents",
      name: "問い合わせの種類",
      sub: "intents",
      group: "calls",
      actor: "admin",
      fields: [f("id", true), f("name", true), f("requires_license", true)],
    },
    {
      id: "knowledge_articles",
      name: "知識記事",
      sub: "knowledge_articles",
      group: "calls",
      actor: "admin",
      fields: [
        f("id", true),
        f("account_id"),
        f("title", true),
        f("body"),
        f("version"),
        f("reviewed_by_user_id", true),
      ],
    },
    {
      id: "skills",
      name: "スキル",
      sub: "skills",
      group: "knowhow",
      actor: "admin",
      fields: [f("id", true), f("name", true)],
    },
    {
      id: "user_skills",
      name: "ユーザーのスキル",
      sub: "user_skills",
      group: "knowhow",
      actor: "admin",
      fields: [f("user_id", true), f("skill_id", true), f("level", true), f("verified_by_user_id")],
    },
    {
      id: "ai_suggestions",
      name: "AI の提案",
      sub: "ai_suggestions",
      group: "knowhow",
      actor: "auto",
      fields: [
        f("id", true),
        f("call_id", true),
        f("turn_id"),
        f("kind", true),
        f("content"),
        f("source_type"),
        f("source_id"),
        f("operator_action", true),
      ],
    },
    {
      id: "qa_reviews",
      name: "品質チェック",
      sub: "qa_reviews",
      group: "quality",
      actor: "admin",
      fields: [
        f("id", true),
        f("call_id", true),
        f("reviewer_user_id"),
        f("score", true),
        f("flags", true),
      ],
    },
    {
      id: "audit_events",
      name: "監査ログ",
      sub: "audit_events",
      group: "quality",
      actor: "auto",
      fields: [
        f("id", true),
        f("account_id"),
        f("user_id", true),
        f("action", true),
        f("object_type"),
        f("object_id"),
        f("at"),
      ],
    },
  ],
  relations: [
    // The four links of the pitch.
    { from: "calls", to: "claims", label: "about", fromCard: "0..n", toCard: "0..1" },
    { from: "claims", to: "policies", label: "covered by", fromCard: "0..n", toCard: "1" },
    { from: "calls", to: "users", label: "handled by", fromCard: "0..n", toCard: "0..1" },
    { from: "transfers", to: "users", label: "transferred to", fromCard: "0..n", toCard: "0..1" },
    // Who belongs where, with which permissions.
    { from: "accounts", to: "memberships", label: "メンバー", fromCard: "1", toCard: "0..n" },
    { from: "users", to: "memberships", label: "所属", fromCard: "1", toCard: "0..n" },
    { from: "roles", to: "memberships", label: "役割", fromCard: "1", toCard: "0..n" },
    { from: "roles", to: "role_permissions", label: "権限", fromCard: "1", toCard: "0..n" },
    // Insurance.
    { from: "accounts", to: "customers", label: "加入者", fromCard: "1", toCard: "0..n" },
    { from: "customers", to: "policies", label: "契約", fromCard: "1", toCard: "0..n" },
    { from: "policies", to: "coverages", label: "補償", fromCard: "1", toCard: "1..n" },
    { from: "claims", to: "coverages", label: "対象の補償", fromCard: "0..n", toCard: "1" },
    // Calls. A transfer keeps the call one row; transfers is its history.
    { from: "accounts", to: "calls", label: "通話", fromCard: "1", toCard: "0..n" },
    { from: "calls", to: "intents", label: "種類", fromCard: "0..n", toCard: "1" },
    { from: "calls", to: "participants", label: "参加者", fromCard: "1", toCard: "1..n" },
    { from: "participants", to: "customers", label: "加入者", fromCard: "0..n", toCard: "0..1" },
    { from: "calls", to: "turns", label: "発話", fromCard: "1", toCard: "0..n" },
    { from: "turns", to: "participants", label: "話した人", fromCard: "0..n", toCard: "1" },
    { from: "calls", to: "transfers", label: "転送の履歴", fromCard: "1", toCard: "0..n" },
    { from: "transfers", to: "queues", label: "transferred to", fromCard: "0..n", toCard: "0..1" },
    { from: "accounts", to: "queues", label: "窓口", fromCard: "1", toCard: "0..n" },
    {
      from: "knowledge_articles",
      to: "users",
      label: "reviewed by",
      fromCard: "0..n",
      toCard: "1",
    },
    // Who knows what.
    { from: "users", to: "user_skills", label: "スキル", fromCard: "1", toCard: "0..n" },
    { from: "skills", to: "user_skills", label: "持つ人", fromCard: "1", toCard: "0..n" },
    { from: "calls", to: "ai_suggestions", label: "AI の提案", fromCard: "1", toCard: "0..n" },
    {
      from: "ai_suggestions",
      to: "knowledge_articles",
      label: "出典",
      fromCard: "0..n",
      toCard: "0..1",
    },
    { from: "ai_suggestions", to: "claims", label: "出典", fromCard: "0..n", toCard: "0..1" },
    // Quality and history.
    { from: "calls", to: "qa_reviews", label: "品質チェック", fromCard: "1", toCard: "0..n" },
    { from: "audit_events", to: "users", label: "した人", fromCard: "0..n", toCard: "1" },
  ],
};
