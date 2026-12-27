import { ChevronLeft, ChevronRight } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function BrandRow({ collapsed, onCollapse, mobile = false }) {
  return (
    <div
      className={cn(
        "flex h-14 shrink-0 items-center border-b border-border",
        collapsed ? "justify-center px-1.5" : "justify-between px-4",
        mobile && "pr-12",
      )}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            "flex shrink-0 items-center justify-center rounded-lg bg-primary font-bold text-primary-foreground",
            collapsed ? "size-7 text-xs" : "size-8 text-sm",
          )}
          aria-hidden="true"
        >
          S
        </span>
        {!collapsed && <span className="text-sm font-semibold">SmartCampus</span>}
      </div>
      {onCollapse && (
        <button
          type="button"
          className="hidden size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground lg:flex"
          aria-label={collapsed ? "Déployer le menu" : "Réduire le menu"}
          onClick={onCollapse}
        >
          {collapsed ? (
            <ChevronRight className="size-3.5" aria-hidden="true" />
          ) : (
            <ChevronLeft className="size-3.5" aria-hidden="true" />
          )}
        </button>
      )}
    </div>
  );
}

function NavItem({ item, active, count, collapsed, onSelect }) {
  const Icon = item.icon;
  const link = (
    <a
      href={item.path}
      aria-current={active ? "page" : undefined}
      onClick={(event) => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onSelect(item.path);
      }}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
        active
          ? "border-r-2 border-brand-600 bg-brand-600/10 font-semibold text-brand-700 dark:bg-brand-500/20 dark:text-brand-400"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        collapsed && "justify-center px-2",
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
      {!collapsed && count > 0 && (
        <span
          className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold text-white"
          aria-label={count + " en attente"}
        >
          {count}
        </span>
      )}
      {collapsed && count > 0 && (
        <span className="sr-only">{count + " en attente"}</span>
      )}
    </a>
  );
  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">
        {item.label}
        {count > 0 ? " (" + count + " en attente)" : ""}
      </TooltipContent>
    </Tooltip>
  );
}

/** Liste de navigation partagée entre la barre latérale desktop et le tiroir mobile. */
export default function SidebarNav({ items, path, badges, collapsed = false, onSelect }) {
  return (
    <nav aria-label="Navigation principale" className="flex-1 space-y-1 overflow-y-auto p-3">
      {items.map((item) => (
        <NavItem
          key={item.path}
          item={item}
          active={path === item.path}
          count={badges?.[item.path] || 0}
          collapsed={collapsed}
          onSelect={onSelect}
        />
      ))}
    </nav>
  );
}
