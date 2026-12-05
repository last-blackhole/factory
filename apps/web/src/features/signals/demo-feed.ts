import type { InitiativeSummary, Signal } from "@/generated/api.ts";

type Kind = Signal["kind"];
// Writes a made-up voice: its kind, the initiative it is about (null: none), and its number.
export type QuoteWriter = (kind: Kind, title: string | null, n: number) => string;

const kinds: Kind[] = ["deal", "interview", "inquiry", "usage", "competitor", "survey"];
const weekMs = 7 * 86_400_000;
// How far back the made-up voices start before the newest real one.
const spanWeeks = 10;
// Of the made-up voices, the share that is evidence for no initiative.
const unlinkedShare = 0.1;
// The RICE scores of the made-up initiatives. `title(i)` names the i-th.
const demoScores = [343, 338, 200, 173, 120, 83];

// Made-up initiatives that join the ranking during the demo, so there is a race to watch.
export const demoInitiatives = (title: (i: number) => string): InitiativeSummary[] =>
  demoScores.map((score, i) => ({
    id: `demo-initiative-${i + 1}`,
    title: title(i),
    problem: "",
    status: "proposed",
    score,
    evidenceCount: 0,
    gate: { userStory: false, alignment: false, reuse: false, evidence: false },
    decisionId: null,
  }));

export const isDemoInitiative = (id: string) => id.startsWith("demo-initiative-");

// A small seeded random number generator (mulberry32), so the demo plays the same every time.
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

// The initiative a voice at `progress` (0 to 1) of the demo is about. Each initiative has its own
// stretch of the demo where most voices are about it, the lowest score first, so the leader changes.
function pick(targets: readonly InitiativeSummary[], progress: number, roll: number) {
  const focus = Math.min(targets.length - 1, Math.floor(progress * targets.length));
  const weights = targets.map((_, i) => (i === focus ? 8 : 1));
  let left = roll * weights.reduce((sum, w) => sum + w, 0);
  return targets.find((_, i) => (left -= weights[i] ?? 0) < 0) ?? targets[0];
}

// The voices the demo feeds in: the real ones, plus made-up ones of every kind up to `total`,
// spread over the weeks before the newest real voice. Screen only: nothing here reaches the API.
export function demoFeed(
  real: readonly Signal[],
  initiatives: readonly InitiativeSummary[],
  write: QuoteWriter,
  // The end of the demo when there is no real voice to end on.
  today: Date,
  total = 200,
): Signal[] {
  const targets = initiatives
    .filter((initiative) => initiative.status !== "agreed" && initiative.score !== null)
    .toSorted((a, b) => (a.score ?? 0) - (b.score ?? 0));
  const newest =
    real.length === 0
      ? today.getTime()
      : Math.max(...real.map((signal) => Date.parse(signal.source.fetchedAt)));
  const start = newest - spanWeeks * weekMs;
  const next = random(42);
  const count = Math.max(0, total - real.length);
  const madeUp = Array.from({ length: count }, (_, i): Signal => {
    const progress = count > 1 ? i / (count - 1) : 1;
    const kind = kinds[Math.floor(next() * kinds.length)] ?? "inquiry";
    const target =
      targets.length > 0 && next() >= unlinkedShare ? pick(targets, progress, next()) : undefined;
    const n = i + 1;
    return {
      id: `demo-${n}`,
      kind,
      quote: write(kind, target?.title ?? null, n),
      source: {
        location: `demo:feed/${kind}-${String(n).padStart(3, "0")}`,
        position: "#1",
        fetchedAt: new Date(start + progress * (newest - start)).toISOString(),
      },
      initiativeIds: target ? [target.id] : [],
    };
  });
  return [...madeUp, ...real];
}
