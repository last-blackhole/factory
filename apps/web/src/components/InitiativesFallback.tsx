import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { initiativeMessages } from "@/components/initiative-messages.ts";
import { useMessages } from "@/i18n/messages.ts";

// What a list of initiatives shows instead while they load, when loading fails, or when there is none.
export function InitiativesFallback({
  isError,
  isPending,
}: {
  isError: boolean;
  isPending: boolean;
}) {
  const t = useMessages(initiativeMessages);
  if (isPending) return <p className="text-sm text-muted-foreground">{t.loading}</p>;
  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{t.loadFailed}</AlertDescription>
      </Alert>
    );
  }
  return <p className="text-sm text-muted-foreground">{t.empty}</p>;
}
