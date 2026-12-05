import type { ErrorHandler } from "hono";
import { HTTPException } from "hono/http-exception";

// Hono catches what a handler throws and answers 500, so the error never
// reaches `withSentry` in index.ts. This hands it to `report` first (ADR 0053).
// The response is the same as Hono's default handler.
export const createErrorHandler =
  (report: (error: unknown) => void): ErrorHandler =>
  (error, c) => {
    if (error instanceof HTTPException) return error.getResponse();
    report(error);
    return c.text("Internal Server Error", 500);
  };
