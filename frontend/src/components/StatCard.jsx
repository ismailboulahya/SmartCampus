import { ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const accents = {
  primary: { bar: "border-l-brand-600", icon: "text-brand-600" },
  success: { bar: "border-l-status-success-bar", icon: "text-status-success-fg" },
  warning: { bar: "border-l-status-warning-bar", icon: "text-status-warning-fg" },
  info: { bar: "border-l-status-info-bar", icon: "text-status-info-fg" },
  danger: { bar: "border-l-status-danger-bar", icon: "text-status-danger-fg" },
  neutral: { bar: "border-l-border", icon: "text-muted-foreground" },
};

/**
 * Carte statistique : bord gauche 4px et icône colorés, libellé en phrase, valeur 24px.
 * Avec `href` ou `onClick`, toute la carte est cliquable.
 * `hint` : ligne courte sous la valeur (ex. « Rien à traiter »).
 */
export default function StatCard({ label, value, icon: Icon, accent = "primary", hint, href, onClick, className }) {
  const clickable = Boolean(href || onClick);
  const tone = accents[accent] || accents.primary;
  const content = (
    <>
      <div className="flex min-h-10 items-start justify-between gap-2">
        <span className="text-xs leading-5 font-medium text-muted-foreground">{label}</span>
        {Icon && <Icon className={cn("size-4 shrink-0", tone.icon)} aria-hidden="true" />}
      </div>
      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="text-2xl font-bold tracking-tight">{value}</span>
        {clickable && (
          <ChevronRight
            className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 motion-safe:group-hover/card:translate-x-0.5"
            aria-hidden="true"
          />
        )}
      </div>
      <p className="mt-1 min-h-4 text-xs text-muted-foreground">{hint}</p>
    </>
  );

  if (!clickable) {
    return (
      <Card className={cn("gap-0 rounded-lg border border-border border-l-4 p-4 shadow-sm", tone.bar, className)}>
        {content}
      </Card>
    );
  }

  function handleClick(event) {
    if (!onClick) return;
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onClick();
  }

  return (
    <Card
      className={cn(
        "gap-0 rounded-lg border border-border border-l-4 p-0 shadow-sm transition-all duration-150 hover:shadow-md motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.99] focus-within:ring-2 focus-within:ring-ring",
        tone.bar,
        className,
      )}
    >
      <a
        href={href || "#"}
        onClick={handleClick}
        className="flex flex-1 flex-col rounded-lg p-4 text-left focus-visible:outline-none"
      >
        {content}
      </a>
    </Card>
  );
}
