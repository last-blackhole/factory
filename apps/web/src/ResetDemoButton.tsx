import { useQueryClient } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog.tsx";
import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { SidebarMenuButton } from "@/components/ui/sidebar.tsx";
import { useResetDemo } from "@/generated/api.ts";
import { shellMessages } from "@/i18n/shell-messages.ts";
import { useMessages } from "@/i18n/messages.ts";

// The sidebar's entry that starts the demo over after a confirmation. Where the API does not offer the reset (any non-2xx),
// it says so and changes nothing.
export function ResetDemoButton() {
  const t = useMessages(shellMessages);
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [deleted, setDeleted] = useState<number | null>(null);
  const reset = useResetDemo({
    mutation: {
      onSuccess: async (res) => {
        // The fetcher throws on a non-2xx, so only the 200 arrives here. The check narrows the type.
        if (res.status !== 200) return;
        setDeleted(res.data.deletedDecisions);
        setOpen(false);
        // Every screen reads again: the decided initiatives are back to "in review".
        await queryClient.invalidateQueries();
      },
    },
  });

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      reset.reset();
      setDeleted(null);
    }
  };

  return (
    <>
      <SidebarMenuButton tooltip={t.resetButton} onClick={() => onOpenChange(true)}>
        <RotateCcw aria-hidden />
        <span>{t.resetButton}</span>
      </SidebarMenuButton>
      {deleted !== null && (
        <Alert role="status" className="fixed top-3 right-3 z-30 w-auto shadow-md">
          <AlertDescription>{t.resetDone(deleted)}</AlertDescription>
        </Alert>
      )}
      <AlertDialog open={open} onOpenChange={onOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.resetTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.resetBody}</AlertDialogDescription>
          </AlertDialogHeader>
          {reset.isError && (
            <Alert variant="destructive">
              <AlertDescription>{t.resetFailed}</AlertDescription>
            </Alert>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>{t.resetCancel}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={reset.isPending}
              onClick={() => reset.mutate()}
            >
              {reset.isPending ? t.resetWorking : t.resetConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
