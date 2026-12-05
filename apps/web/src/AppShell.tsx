import { Link, Outlet } from "@tanstack/react-router";
import { useEffect } from "react";
import { BlackholeMark } from "@/components/BlackholeMark.tsx";
import { SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar.tsx";
import { useLocale } from "@/i18n/locale.ts";
import { useMessages } from "@/i18n/messages.ts";
import { shellMessages } from "@/i18n/shell-messages.ts";
import { AppSidebar } from "./AppSidebar.tsx";

// The frame around every screen: the sidebar, and a bar with the mark. On a narrow screen the sidebar is hidden, so the bar also
// holds the button that opens it; on a wide one that button sits at the top of the sidebar.
export function AppShell() {
  const [locale] = useLocale();
  const t = useMessages(shellMessages);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <SidebarProvider>
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
          <NarrowScreenSidebarTrigger />
          <Link to="/signals" aria-label={t.appName} className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground [&>svg]:size-4">
              <BlackholeMark />
            </span>
            <span className="font-heading text-lg">{t.appName}</span>
          </Link>
        </header>
        <main className="flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </SidebarProvider>
  );
}

function NarrowScreenSidebarTrigger() {
  const { isMobile } = useSidebar();
  return isMobile ? <SidebarTrigger className="-ml-1" /> : null;
}
