import { beforeEach, describe, expect, test } from "bun:test";
import { issueKeyLines } from "../scripts/issue-mcp-key.ts";
import { createDatabase } from "./env.ts";
import { generateKey, hashKey, issueKey, resolveCaller } from "./mcp-auth.ts";
import { createTestDatabase } from "./test-support.ts";

let d1: D1Database;
beforeEach(() => {
  d1 = createTestDatabase();
});

describe("generateKey", () => {
  test("makes lb_ and 43 characters of base64url, never the same twice", () => {
    const keys = Array.from({ length: 50 }, generateKey);
    for (const key of keys) expect(key).toMatch(/^lb_[A-Za-z0-9_-]{43}$/);
    expect(new Set(keys).size).toBe(50);
  });
});

describe("hashKey", () => {
  test("is the lowercase hex SHA-256 of the whole key", async () => {
    // The well-known SHA-256 of "abc".
    expect(await hashKey("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("issueKey", () => {
  test("registers a key that resolves to its workspace, and keeps only the hash", async () => {
    const { key, statement } = await issueKey("acme-1", new Date(1796094000000));
    expect(statement).not.toContain(key);
    expect(statement).toContain(await hashKey(key));
    expect(statement).toEndWith(", 'acme-1', 1796094000000);");

    await d1.prepare(statement).run();
    expect(await resolveCaller(createDatabase(d1), `Bearer ${key}`)).toEqual({
      kind: "workspace",
      workspace: "acme-1",
    });
  });

  test.each(["", "Acme", "-acme", "a b", "a'; DROP TABLE x; --", "a".repeat(64)])(
    "refuses the workspace name %j",
    async (name) => {
      await expect(issueKey(name, new Date())).rejects.toThrow("ワークスペース名");
    },
  );
});

describe("issueKeyLines", () => {
  test("shows the key once, the statement, and how to apply it locally", async () => {
    const lines = await issueKeyLines("acme", new Date(0));
    const text = lines.join("\n");
    const key = /lb_[A-Za-z0-9_-]{43}/.exec(text)?.[0] ?? "";
    expect(text.split(key)).toHaveLength(2);
    expect(text).toContain("INSERT INTO mcp_api_keys");
    expect(text).toContain("./cf-node.sh d1 raw 00000000-0000-4000-8000-000000000000 --local");
  });

  test("asks for a workspace", async () => {
    await expect(issueKeyLines(undefined, new Date())).rejects.toThrow("使い方");
  });
});

describe("resolveCaller", () => {
  const resolve = (header: string | null | undefined) => resolveCaller(createDatabase(d1), header);

  test("is anonymous without the header", async () => {
    expect(await resolve(undefined)).toEqual({ kind: "anonymous" });
    expect(await resolve(null)).toEqual({ kind: "anonymous" });
  });

  test("rejects every other header that is not a known key as a Bearer", async () => {
    const { key, statement } = await issueKey("acme", new Date());
    await d1.prepare(statement).run();
    for (const header of [
      "",
      key,
      `Basic ${key}`,
      `Bearer ${key} extra`,
      `Bearer  ${key}`,
      `Bearer ${key.slice(0, -1)}`,
      `Bearer ${generateKey()}`,
    ]) {
      expect(await resolve(header)).toBe("rejected");
    }
    expect(await resolve(`Bearer ${key}`)).toEqual({ kind: "workspace", workspace: "acme" });
    expect(await resolve(`bearer ${key}`)).toEqual({ kind: "workspace", workspace: "acme" });
  });

  test("stops recognizing a key once its row is deleted", async () => {
    const { key, statement } = await issueKey("acme", new Date());
    await d1.prepare(statement).run();
    await d1.prepare("DELETE FROM mcp_api_keys").run();
    expect(await resolve(`Bearer ${key}`)).toBe("rejected");
  });
});
