import { evidence, signals } from "@kfc/db";
import type { Locale, Signal } from "@kfc/shared";
import { desc } from "drizzle-orm";
import type { Database } from "../env.ts";
import { pick } from "../locale.ts";

export type SignalRow = typeof signals.$inferSelect;

// The initiative ids each signal is evidence for, from evidence rows.
export const groupInitiativeIds = (
  links: { signalId: string; initiativeId: string }[],
): Map<string, string[]> => {
  const grouped = new Map<string, string[]>();
  for (const { signalId, initiativeId } of links) {
    grouped.set(signalId, [...(grouped.get(signalId) ?? []), initiativeId]);
  }
  return grouped;
};

export const toSignal = (row: SignalRow, initiativeIds: string[], locale: Locale): Signal => ({
  id: row.id,
  kind: row.kind,
  quote: pick(locale, row.quoteJa, row.quoteEn),
  source: {
    location: row.sourceLocation,
    position: row.sourcePosition,
    fetchedAt: row.fetchedAt.toISOString(),
  },
  initiativeIds,
});

// Every signal, newest first.
export const listSignals = async (db: Database, locale: Locale): Promise<Signal[]> => {
  const [rows, links] = await db.batch([
    db.select().from(signals).orderBy(desc(signals.fetchedAt), signals.id),
    db
      .select({ signalId: evidence.signalId, initiativeId: evidence.initiativeId })
      .from(evidence)
      .orderBy(evidence.initiativeId),
  ]);
  const initiativeIds = groupInitiativeIds(links);
  return rows.map((row) => toSignal(row, initiativeIds.get(row.id) ?? [], locale));
};
