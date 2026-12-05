import { Link, useLocation } from "@tanstack/react-router";
import { BookText, Ellipsis, Globe, MessagesSquare, Network, Target } from "lucide-react";
import { BlackholeMark } from "@/components/BlackholeMark.tsx";
import { CallWellSymbol, CallWellWordmark } from "@/components/CallWellLogo.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLinkItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar.tsx";
import { useLocale } from "@/i18n/locale.ts";
import { useMessages } from "@/i18n/messages.ts";
import { shellMessages } from "@/i18n/shell-messages.ts";
import { ResetDemoButton } from "./ResetDemoButton.tsx";

const languages = [
  { locale: "en", code: "EN", name: "English", label: "EN" },
  { locale: "ja", code: "JA", name: "日本語", label: "日本語" },
] as const;

// The mark, one entry per main screen, and at the foot the rarer screens (under More) and the settings. Collapsed, it shows the icons
// only: each entry keeps its name for screen readers and as a tooltip.
export function AppSidebar() {
  const t = useMessages(shellMessages);
  const [locale, setLocale] = useLocale();
  const pathname = useLocation({ select: (location) => location.pathname });

  const screens = [
    { to: "/signals", label: t.signals, icon: Target },
    { to: "/decision-room", label: t.decisionRoom, icon: MessagesSquare },
    { to: "/org-ontology", label: t.orgOntology, icon: Network },
    { to: "/world-ontology", label: t.worldOntology, icon: Globe },
  ] as const;

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link to="/signals" aria-label={t.appName} />}>
              <span className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <BlackholeMark />
              </span>
              <span className="font-heading text-lg">{t.appName}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <nav aria-label={t.nav}>
              <SidebarMenu>
                {screens.map((screen) => (
                  <SidebarMenuItem key={screen.to}>
                    <SidebarMenuButton
                      tooltip={screen.label}
                      isActive={pathname.startsWith(screen.to)}
                      render={<Link to={screen.to} aria-label={screen.label} />}
                    >
                      <screen.icon aria-hidden />
                      <span>{screen.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </nav>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarGroup className="p-0">
          <SidebarGroupLabel>{t.connectedProducts}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip={t.connectedTo("CallWell")}
                  aria-label={t.connectedTo("CallWell")}
                  className="cursor-default hover:bg-transparent active:bg-transparent"
                  render={<div role="status" />}
                >
                  <CallWellSymbol className="shrink-0" />
                  <CallWellWordmark className="h-3.5! w-auto! shrink-0" />
                  <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span aria-hidden className="size-1.5 rounded-full bg-success" />
                    {t.connected}
                  </span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton
                    tooltip={t.more}
                    isActive={pathname.startsWith("/ledger")}
                    aria-label={t.more}
                  />
                }
              >
                <Ellipsis aria-hidden />
                <span>{t.more}</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="right" align="end">
                <DropdownMenuLinkItem render={<Link to="/ledger" />}>
                  <BookText aria-hidden />
                  {t.ledger}
                </DropdownMenuLinkItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
        <SidebarGroup className="p-0">
          <SidebarGroupLabel>{t.language}</SidebarGroupLabel>
          <SidebarGroupContent role="group" aria-label={t.language}>
            <SidebarMenu>
              {languages.map((language) => (
                <SidebarMenuItem key={language.locale}>
                  <SidebarMenuButton
                    tooltip={language.name}
                    isActive={locale === language.locale}
                    aria-label={language.label}
                    aria-pressed={locale === language.locale}
                    onClick={() => setLocale(language.locale)}
                  >
                    <span className="w-4 shrink-0 text-center text-xs font-medium">
                      {language.code}
                    </span>
                    <span>{language.name}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarMenu>
          <SidebarMenuItem>
            <ResetDemoButton />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
