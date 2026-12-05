import * as z from "zod";
import type { Bindings } from "../env.ts";

// Starts one run of the Claude Code routine (ADR 0054). `text` reaches the session as the
// <routine-fire-payload> block. The endpoint is experimental, has no idempotency key, and answers
// as soon as the session exists, without waiting for it to finish.
export type FireRoutine = (
  text: string,
) => Promise<{ ok: true; sessionId: string; sessionUrl: string } | { ok: false; status: number }>;

const fireResponseSchema = z.object({
  claude_code_session_id: z.string().min(1),
  claude_code_session_url: z.url({ protocol: /^https$/ }),
});

// Null when the routine is not set up: its URL and token are Worker secrets, registered by a person.
export const routineFirer = (env: Bindings, fetchFn: typeof fetch = fetch): FireRoutine | null => {
  const url = env.FACTORY_ROUTINE_URL;
  const token = env.FACTORY_ROUTINE_TOKEN;
  if (!url || !token) return null;
  return async (text) => {
    const response = await fetchFn(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "anthropic-version": "2023-06-01",
        "anthropic-beta": "experimental-cc-routine-2026-04-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
    });
    if (!response.ok) return { ok: false, status: response.status };
    const parsed = fireResponseSchema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) return { ok: false, status: response.status };
    return {
      ok: true,
      sessionId: parsed.data.claude_code_session_id,
      sessionUrl: parsed.data.claude_code_session_url,
    };
  };
};
