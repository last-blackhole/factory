// Stands in for the Claude Code routine's fire endpoint during `bun run e2e` (ADR 0054).
// POST /fire answers like the routine does and remembers what it was sent; GET /fires lists that.
const port = Number(process.env["E2E_ROUTINE_PORT"] ?? 8791);
const fires: { authorization: string | null; body: unknown }[] = [];

Bun.serve({
  port,
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (request.method === "GET" && pathname === "/fires") return Response.json(fires);
    if (request.method === "GET" && pathname === "/health") return new Response("ok");
    if (request.method !== "POST" || pathname !== "/fire")
      return new Response(null, { status: 404 });
    fires.push({ authorization: request.headers.get("authorization"), body: await request.json() });
    const id = `session_e2e_${fires.length}`;
    return Response.json({
      type: "routine_fire",
      claude_code_session_id: id,
      claude_code_session_url: `https://claude.ai/code/${id}`,
    });
  },
});
