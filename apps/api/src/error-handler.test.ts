import { describe, expect, test } from "bun:test";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { createErrorHandler } from "./error-handler.ts";

const appThrowing = (error: unknown) => {
  const reported: unknown[] = [];
  const app = new Hono()
    .get("/", () => {
      throw error;
    })
    .onError(createErrorHandler((e) => reported.push(e)));
  return { app, reported };
};

describe("createErrorHandler", () => {
  test("reports an unexpected error and answers 500", async () => {
    const error = new Error("boom");
    const { app, reported } = appThrowing(error);
    const res = await app.request("/");
    expect(res.status).toBe(500);
    expect(await res.text()).toBe("Internal Server Error");
    expect(reported).toEqual([error]);
  });

  test("answers an HTTPException with its own response, without reporting it", async () => {
    const { app, reported } = appThrowing(new HTTPException(403, { message: "no" }));
    const res = await app.request("/");
    expect(res.status).toBe(403);
    expect(reported).toEqual([]);
  });
});
