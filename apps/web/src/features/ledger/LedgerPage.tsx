import { PageHead } from "@/components/PageHead.tsx";
import { useMessages } from "@/i18n/messages.ts";
import { initiativeDecisionMessages } from "./initiative-decision-messages.ts";
import { InitiativeDecisions } from "./InitiativeDecisions.tsx";

// The record of what the Decision room decided: one card per decided initiative.
export function LedgerPage() {
  const t = useMessages(initiativeDecisionMessages);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHead title={t.title} lead={t.lead} />
      <InitiativeDecisions />
    </div>
  );
}
