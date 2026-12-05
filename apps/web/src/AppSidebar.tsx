import { Link, useLocation } from "@tanstack/react-router";
import { BookText, Ellipsis, Globe, MessagesSquare, Network, Plug, Target } from "lucide-react";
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
  SidebarTrigger,
} from "@/components/ui/sidebar.tsx";
import { useLocale } from "@/i18n/locale.ts";
import { useMessages } from "@/i18n/messages.ts";
import { shellMessages } from "@/i18n/shell-messages.ts";
import { ResetDemoButton } from "./ResetDemoButton.tsx";

const languages = [
  { locale: "en", code: "EN", name: "English", label: "EN" },
  { locale: "ja", code: "JA", name: "日本語", label: "日本語" },
] as const;

// The Developer Docs are a separate Worker (ADR 0048). Japanese is at the root and English under /en/ (ADR 0051).
const devDocsUrl = "https://c0mpiled-kfc-dev-docs.taikid16.workers.dev";

// One entry per main screen, and at the foot the rarer screens (under More) and the settings. Collapsed, it shows the icons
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
      {/* As tall as the bar beside it, so their lines meet. Folded, the button sits above the icons. */}
      <SidebarHeader className="h-12 flex-row items-center justify-end border-b group-data-[collapsible=icon]:justify-center">
        <SidebarTrigger />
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
                {/* Tinted with the connection's color and taller than the entries around it, so the connected product stands out. */}
                <SidebarMenuButton
                  size="lg"
                  tooltip={t.connectedTo("CallWell")}
                  className="cursor-default border border-success/40 bg-success/10 shadow-sm hover:bg-success/10 active:bg-success/10 group-data-[collapsible=icon]:border-0"
                  render={<div />}
                >
                  <CallWellSymbol className="size-6! shrink-0" />
                  <CallWellWordmark className="h-[18px]! w-auto! shrink-0" />
                  <span className="ml-auto flex items-center gap-1.5 rounded-full bg-success/15 px-2 py-0.5 text-xs font-medium text-success">
                    <span aria-hidden className="relative flex size-2">
                      <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:hidden" />
                      <span className="relative inline-flex size-2 rounded-full bg-success" />
                    </span>
                    {t.connected}
                  </span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip={t.mcpDocs}
              aria-label={t.mcpDocs}
              render={
                <a
                  href={`${devDocsUrl}${locale === "en" ? "/en" : ""}/mcp`}
                  target="_blank"
                  rel="noreferrer"
                />
              }
            >
              <Plug aria-hidden />
              <span>{t.mcp}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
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
                    size="sm"
                    tooltip={language.name}
                    isActive={locale === language.locale}
                    aria-label={language.label}
                    aria-pressed={locale === language.locale}
                    onClick={() => setLocale(language.locale)}
                  >
                    <span className="w-4 shrink-0 text-center text-[10px] font-medium">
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
