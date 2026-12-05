import { PageHead } from "@/components/PageHead.tsx";
import { InitiativeList } from "@/components/InitiativeList.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { useMessages } from "@/i18n/messages.ts";
import { decisionRoomMessages } from "./messages.ts";

export function InitiativeListPage() {
  const t = useMessages(decisionRoomMessages);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHead title={t.listTitle} lead={t.listLead} />
      <Card>
        <CardContent>
          <InitiativeList />
        </CardContent>
      </Card>
    </div>
  );
}
