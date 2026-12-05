// Who is calling the handoff MCP server (ADR 0050). A request carries no key, or the API key of a
// workspace. The key is checked here, once, before any tool runs: the tools never see the header
// or the hash, only the resulting `Caller`.
import { mcpApiKeys } from "@kfc/db";
import { eq } from "drizzle-orm";
import type { Database } from "./env.ts";

export type Caller = { kind: "anonymous" } | { kind: "workspace"; workspace: string };

// `lb_` and 32 random bytes as unpadded base64url (43 characters).
const keyPattern = /^lb_[A-Za-z0-9_-]{43}$/;

// A workspace name goes into an SQL statement that a person pastes (see the issue script), so it
// is limited to what needs no escaping.
export const workspaceNamePattern = /^[a-z0-9][a-z0-9-]{0,62}$/;

const toHex = (bytes: ArrayBuffer): string =>
  [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

/** Lowercase hex SHA-256 of a text. */
export async function sha256Hex(text: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

/** The hash that is stored in place of a key. */
export const hashKey = sha256Hex;

/** A new API key: `lb_` and 32 random bytes as base64url. */
export function generateKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const base64 = btoa(String.fromCharCode(...bytes));
  return `lb_${base64.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")}`;
}

/**
 * The caller behind an `Authorization` header, or "rejected" when a header is present but does
 * not hold a known key. Whatever the reason, the answer is the same.
 */
export async function resolveCaller(
  db: Database,
  authorization: string | null | undefined,
): Promise<Caller | "rejected"> {
  if (authorization === null || authorization === undefined) return { kind: "anonymous" };
  const key = /^Bearer (\S+)$/i.exec(authorization)?.[1];
  // A key of the wrong shape cannot be in the table, so the lookup is skipped.
  if (key === undefined || !keyPattern.test(key)) return "rejected";
  const [row] = await db
    .select({ workspace: mcpApiKeys.workspace })
    .from(mcpApiKeys)
    .where(eq(mcpApiKeys.keyHash, await hashKey(key)));
  return row === undefined ? "rejected" : { kind: "workspace", workspace: row.workspace };
}

/** A new key for a workspace, and the one statement that registers it. Nothing is stored here. */
export async function issueKey(
  workspace: string,
  now: Date,
): Promise<{ key: string; statement: string }> {
  if (!workspaceNamePattern.test(workspace)) {
    throw new Error(
      "ワークスペース名は、小文字の英数字とハイフンで、63 文字までです。先頭はハイフンにできません。",
    );
  }
  const key = generateKey();
  const hash = await hashKey(key);
  return {
    key,
    statement: `INSERT INTO mcp_api_keys (key_hash, workspace, created_at) VALUES ('${hash}', '${workspace}', ${now.getTime()});`,
  };
}
