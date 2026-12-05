// Helpers for the screen tests. The screens talk to the real API routes, backed by an in-memory
// database that has the real migrations but no demo data: each test creates the rows it needs.
import app from "@kfc/api";
import { createTestDatabase, insertRow } from "@kfc/api/test-support";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { createAppRouter } from "./router.tsx";

export type Handler = (path: string, init?: RequestInit) => Response | Promise<Response>;
// May return nothing, to let the real API answer.
export type Override = (path: string, init?: RequestInit) => Response | undefined;

export const serveWith = (handler: Handler) => {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input), "http://localhost");
    return handler(url.pathname + url.search, init);
  }) as typeof fetch;
};

// Serves the API from a fresh database, with the demo reset on as in local dev and PR previews.
// `override` can answer a request itself (e.g. a failure).
export function serveApi(override?: Override) {
  const db = createTestDatabase();
  const env = { DB: db, DEMO_RESET_ENABLED: "true" };
  serveWith((path, init) => override?.(path, init) ?? app.request(path, init, env));
  return db;
}

export function renderApp(path: string) {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [path] }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const utils = render(
    <Provider store={createStore()}>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </Provider>,
  );
  return { ...utils, router };
}

type Row = Record<string, string | number | null>;
const at = Date.UTC(2026, 11, 1);

export const addInitiative = (db: D1Database, id: string, over: Row = {}) =>
  insertRow(db, "initiatives", {
    id,
    title: `施策 ${id}`,
    problem: `困りごと ${id}`,
    status: "in_review",
    user_story_persona: "経理担当",
    user_story_job: "請求の承認",
    user_story_change: "画面を行き来せず承認できる",
    objective: "請求処理の時間を減らす",
    key_result: "操作を 7 回から 3 回にする",
    measure_event: "invoice_approved",
    measure_threshold: "操作回数の中央値が 3 回以下",
    baseline_nav_entries: 5,
    baseline_concepts: 12,
    baseline_settings: 9,
    baseline_operations: 7,
    created_at: at,
    ...over,
  });

export const addCandidate = (db: D1Database, id: string, initiativeId: string, over: Row = {}) =>
  insertRow(db, "initiative_candidates", {
    id,
    initiative_id: initiativeId,
    approach: "extend",
    title: `案 ${id}`,
    summary: "何をするか",
    reach: 120,
    impact: 2,
    confidence: 0.8,
    effort: 2,
    nav_entries: 5,
    concepts: 12,
    settings: 9,
    operations: 2,
    reuses: null,
    ...over,
  });

export const addSignal = (db: D1Database, id: string, over: Row = {}) =>
  insertRow(db, "signals", {
    id,
    kind: "inquiry",
    quote: `声 ${id}`,
    source_location: `demo:${id}`,
    source_position: "3 件目",
    fetched_at: at,
    ...over,
  });

export const link = (db: D1Database, signalId: string, initiativeId: string) =>
  insertRow(db, "evidence", {
    id: `${signalId}-${initiativeId}`,
    signal_id: signalId,
    initiative_id: initiativeId,
    created_at: at,
  });
