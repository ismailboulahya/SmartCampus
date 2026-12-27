import { useEffect, useRef, useState } from "react";
import { Menu, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { navFor } from "@/lib/navigation";
import SidebarNav, { BrandRow } from "@/components/layout/Sidebar";
import AccountPanel from "@/components/layout/AccountPanel";

const COLLAPSE_KEY = "smartcampus-sidebar-collapsed";

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

function BottomTab({ item, active, count, onSelect }) {
  const Icon = item.icon;
  return (
    <a
      href={item.path}
      aria-current={active ? "page" : undefined}
      onClick={(event) => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onSelect(item.path);
      }}
      className={cn(
        "flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5",
        active ? "text-brand-700 dark:text-brand-400" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <span className="relative">
        <Icon className="size-5" aria-hidden="true" />
        {count > 0 && (
          <span aria-hidden="true" className="absolute -top-0.5 -right-1 size-2 rounded-full bg-rose-500" />
        )}
      </span>
      <span className="max-w-full truncate text-[10px] leading-none font-medium">{item.label}</span>
      {count > 0 && <span className="sr-only">{count + " en attente"}</span>}
    </a>
  );
}

/**
 * Coque applicative : barre latérale 256/64px, header 64px, barre d'onglets
 * mobile 64px et tiroir latéral sous 1024px (FRONTEND.md §4, §5, §6, §9).
 */
export default function AppShell({ session, path, pages, badges = {}, onNavigate, onLogout, children }) {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const mainRef = useRef(null);
  const items = navFor(session.me.role);
  const wide = items.length > 5;
  const primary = wide ? items.slice(0, 4) : items;
  const extra = wide ? items.slice(4) : [];
  const extraCount = extra.reduce((total, item) => total + (badges[item.path] || 0), 0);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
    } catch {
      // Stockage indisponible : l'état reste en mémoire.
    }
  }, [collapsed]);

  // Seul <main> défile : on revient en haut à chaque changement de route.
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [path]);

  const select = (next) => {
    setDrawerOpen(false);
    setMoreOpen(false);
    onNavigate(next);
  };

  return (
    <TooltipProvider delayDuration={0}>
      <div className="flex h-dvh overflow-hidden bg-background">
        <aside
          className={cn(
            "hidden shrink-0 flex-col border-r border-border bg-background transition-[width] duration-300 lg:flex",
            collapsed ? "w-16" : "w-64",
          )}
        >
          <BrandRow collapsed={collapsed} onCollapse={() => setCollapsed((value) => !value)} />
          <SidebarNav
            items={items}
            path={path}
            badges={badges}
            collapsed={collapsed}
            onSelect={select}
          />
          {!collapsed && (
            <div className="border-t border-border p-4 text-xs text-muted-foreground">SmartCampus</div>
          )}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-background px-4">
            <div className="flex min-w-0 items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="min-h-[44px] min-w-[44px] text-muted-foreground lg:hidden"
                aria-label="Ouvrir le menu"
                aria-haspopup="dialog"
                onClick={() => setDrawerOpen(true)}
              >
                <Menu className="size-5" aria-hidden="true" />
              </Button>
              <span className="truncate text-sm font-semibold">{pages[path]}</span>
            </div>
            <AccountPanel
              me={session.me}
              openAdmin={
                session.me.role === "ADMIN" || session.me.role === "SUPERADMIN"
                  ? () => select("/admin/comptes")
                  : undefined
              }
              onLogout={onLogout}
            />
          </header>

          <main
            ref={mainRef}
            className="m-0 max-w-none flex-1 overflow-y-auto p-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:p-6 md:pb-[calc(6rem+env(safe-area-inset-bottom))] lg:p-8 lg:pb-8"
          >
            {children}
          </main>
        </div>

        <nav
          aria-label="Navigation mobile"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          <div className="flex h-16 items-stretch">
            {primary.map((item) => (
              <BottomTab
                key={item.path}
                item={item}
                active={path === item.path}
                count={badges[item.path] || 0}
                onSelect={select}
              />
            ))}
            {wide && (
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setMoreOpen(true)}
                className="flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-muted-foreground hover:text-foreground"
              >
                <span className="relative">
                  <MoreHorizontal className="size-5" aria-hidden="true" />
                  {extraCount > 0 && (
                    <span aria-hidden="true" className="absolute -top-0.5 -right-1 size-2 rounded-full bg-rose-500" />
                  )}
                </span>
                <span className="text-[10px] leading-none font-medium">Plus</span>
                {extraCount > 0 && <span className="sr-only">{extraCount + " en attente"}</span>}
              </button>
            )}
          </div>
        </nav>

        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetContent side="left" className="w-64 max-w-[80vw] gap-0 bg-background p-0">
            <SheetHeader className="sr-only">
              <SheetTitle>Menu de navigation</SheetTitle>
              <SheetDescription>Choisissez une page SmartCampus.</SheetDescription>
            </SheetHeader>
            <BrandRow mobile />
            <SidebarNav items={items} path={path} badges={badges} onSelect={select} />
          </SheetContent>
        </Sheet>

        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetContent side="bottom" className="max-h-[70dvh] gap-0 rounded-t-2xl bg-background p-0">
            <SheetHeader className="border-b border-border px-4 py-3">
              <SheetTitle className="text-sm font-semibold">Plus</SheetTitle>
              <SheetDescription className="sr-only">Autres pages de votre espace.</SheetDescription>
            </SheetHeader>
            <nav aria-label="Autres pages" className="space-y-1 overflow-y-auto p-3">
              {extra.map((item) => {
                const Icon = item.icon;
                const count = badges[item.path] || 0;
                return (
                  <a
                    key={item.path}
                    href={item.path}
                    aria-current={path === item.path ? "page" : undefined}
                    onClick={(event) => {
                      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                      event.preventDefault();
                      select(item.path);
                    }}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium",
                      path === item.path
                        ? "bg-brand-600/10 text-brand-700 dark:bg-brand-500/20 dark:text-brand-400"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Icon className="size-5 shrink-0" aria-hidden="true" />
                    <span className="flex-1">{item.label}</span>
                    {count > 0 && (
                      <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">
                        {count}
                      </span>
                    )}
                  </a>
                );
              })}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </TooltipProvider>
  );
}
