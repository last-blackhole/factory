// Sends behavior events (ADR 0013) for Gate B to count. Never throws and never waits: measuring
// must not get in the way of what the person is doing.
import type { BehaviorActor, BehaviorEventName, NewBehaviorEvent } from "@kfc/shared";

const actorKey = "behavior-actor";
const sessionKey = "behavior-session";

// A persona agent opens the app with `?actor=simulated` (ADR 0013). The tab remembers it, so the
// pages it moves to afterwards count as simulated too.
export const currentActor = (): BehaviorActor => {
  if (new URLSearchParams(location.search).get("actor") === "simulated") {
    sessionStorage.setItem(actorKey, "simulated");
  }
  return sessionStorage.getItem(actorKey) === "simulated" ? "simulated" : "real";
};

const currentSessionId = (): string => {
  const saved = sessionStorage.getItem(sessionKey);
  if (saved !== null) return saved;
  const id = crypto.randomUUID();
  sessionStorage.setItem(sessionKey, id);
  return id;
};

export const track = (name: BehaviorEventName): void => {
  try {
    const event: NewBehaviorEvent = { name, actor: currentActor(), sessionId: currentSessionId() };
    const body = JSON.stringify(event);
    // A beacon is still sent when the page is left right after, as "open in app" does.
    const sent = navigator.sendBeacon?.(
      "/api/events",
      new Blob([body], { type: "application/json" }),
    );
    if (sent === true) return;
    void fetch("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // A lost event only lowers the count. It never stops the screen.
  }
};
