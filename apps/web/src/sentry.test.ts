import { afterEach, describe, expect, test } from "bun:test";
import { getClient } from "@sentry/react";
import { initSentry, reactErrorHandlers } from "./sentry.ts";

// Nothing listens on this port, so a test never reaches a real Sentry.
const dsn = "http://key@127.0.0.1:9/0";

afterEach(async () => {
  await getClient()?.close();
});

describe("initSentry", () => {
  test("starts nothing without a DSN", () => {
    expect(initSentry({})).toBe(false);
    expect(getClient()).toBeUndefined();
  });

  test("starts Sentry with the build's environment and release", () => {
    expect(initSentry({ dsn, environment: "preview", release: "abc" })).toBe(true);
    const options = getClient()?.getOptions();
    expect(options?.environment).toBe("preview");
    expect(options?.release).toBe("abc");
  });

  test("falls back to production when the environment is empty", () => {
    initSentry({ dsn, environment: "" });
    expect(getClient()?.getOptions().environment).toBe("production");
  });
});

describe("reactErrorHandlers", () => {
  test("send a React error to Sentry with its component stack", async () => {
    initSentry({ dsn });
    const sent: unknown[] = [];
    getClient()?.on("beforeSendEvent", (event) => sent.push(event));
    const error = new Error("render failed");
    reactErrorHandlers.onCaughtError(error, { componentStack: "\n    at Broken" });
    await getClient()?.flush(1000);
    expect(sent).toHaveLength(1);
  });
});
