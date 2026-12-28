import { cn } from "@/lib/utils";

export function BrandRow({ mobile = false }) {
  return (
    <div
      className={cn(
        "flex h-14 shrink-0 items-center gap-2.5 border-b border-border px-4",
        mobile && "pr-12",
      )}
    >
      <span
        className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground"
        aria-hidden="true"
      >
        S
      </span>
      <span className="text-sm font-semibold">SmartCampus</span>
    </div>
  );
}

function NavItem({ item, active, count, onSelect }) {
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
        "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "bg-brand-600/10 font-semibold text-brand-700 dark:bg-brand-500/20 dark:text-brand-400"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      <span className="flex-1 truncate">{item.label}</span>
      {count > 0 && (
        <span
          className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold text-white"
          aria-label={count + " en attente"}
        >
          {count}
        </span>
      )}
    </a>
  );
}

/** Liste de navigation partagée entre la barre latérale desktop et le tiroir mobile. */
export default function SidebarNav({ items, path, badges, onSelect }) {
  return (
    <nav aria-label="Navigation principale" className="flex-1 space-y-1 overflow-y-auto p-3">
      {items.map((item) => (
        <NavItem
          key={item.path}
          item={item}
          active={path === item.path}
          count={badges?.[item.path] || 0}
          onSelect={onSelect}
        />
      ))}
    </nav>
  );
}
