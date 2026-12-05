import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { currentActor, track } from "./track.ts";

let beacon: ReturnType<typeof mock>;
let fetchMock: ReturnType<typeof mock>;
const realFetch = globalThis.fetch;

const useBeacon = (result: boolean) => {
  beacon = mock(() => result);
  Object.defineProperty(navigator, "sendBeacon", { value: beacon, configurable: true });
};

const sentBlob = (call = 0) => beacon.mock.calls[call]?.[1] as Blob;
const beaconBody = async (call = 0) =>
  JSON.parse(await sentBlob(call).text()) as Record<string, string>;

beforeEach(() => {
  sessionStorage.clear();
  history.replaceState(null, "", "/");
  useBeacon(true);
  fetchMock = mock(() => Promise.resolve(new Response(null, { status: 202 })));
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

test("sends the event as a beacon to the events API", async () => {
  track("prompt_copied");

  expect(beacon).toHaveBeenCalledTimes(1);
  expect(beacon.mock.calls[0]?.[0]).toBe("/api/events");
  expect(sentBlob().type).toBe("application/json");
  expect(await beaconBody()).toEqual({
    name: "prompt_copied",
    actor: "real",
    sessionId: expect.stringMatching(/^[0-9a-f-]{36}$/),
  });
  expect(fetchMock).not.toHaveBeenCalled();
});

test("keeps one session id for the tab", async () => {
  track("prompt_copied");
  track("prompt_copied");
  expect((await beaconBody(0))["sessionId"]).toBe((await beaconBody(1))["sessionId"]);
});

test("falls back to fetch when the beacon is not queued", () => {
  useBeacon(false);
  track("prompt_copied");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/events");
});

test("never throws, even when nothing can be sent", () => {
  Object.defineProperty(navigator, "sendBeacon", {
    value: () => {
      throw new Error("blocked");
    },
    configurable: true,
  });
  expect(() => track("prompt_copied")).not.toThrow();
});

test("a tab opened with ?actor=simulated stays simulated after it moves on", () => {
  expect(currentActor()).toBe("real");

  history.replaceState(null, "", "/?actor=simulated");
  expect(currentActor()).toBe("simulated");

  history.replaceState(null, "", "/initiatives");
  expect(currentActor()).toBe("simulated");
});
