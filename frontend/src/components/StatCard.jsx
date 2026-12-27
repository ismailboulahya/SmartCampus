import { ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const accents = {
  primary: "border-l-brand-600",
  success: "border-l-status-success-bar",
  warning: "border-l-status-warning-bar",
  info: "border-l-status-info-bar",
  danger: "border-l-status-danger-bar",
  neutral: "border-l-border",
};

/**
 * Carte statistique : bord gauche 4px, libellé en phrase, valeur 24px.
 * À zéro, la carte reste neutre : la couleur n'apparaît que s'il y a une action à faire.
 * Avec `href` ou `onClick`, toute la carte est cliquable.
 * `hint` : ligne courte sous la valeur (ex. « Rien à traiter »).
 */
export default function StatCard({ label, value, icon: Icon, accent = "primary", hint, href, onClick, className }) {
  const clickable = Boolean(href || onClick);
  const neutral = value === 0 || value === "—";
  const tone = neutral ? accents.neutral : accents[accent] || accents.primary;
  const content = (
    <>
      <div className="flex min-h-10 items-start justify-between gap-2">
        <span className="text-xs leading-5 font-medium text-muted-foreground">{label}</span>
        {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
      </div>
      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="text-2xl font-bold tracking-tight">{value}</span>
        {clickable && (
          <ChevronRight
            className="size-4 shrink-0 text-muted-foreground transition-transform group-hover/card:translate-x-0.5"
            aria-hidden="true"
          />
        )}
      </div>
      <p className="mt-1 min-h-4 text-xs text-muted-foreground">{hint}</p>
    </>
  );

  if (!clickable) {
    return (
      <Card className={cn("gap-0 rounded-lg border border-border border-l-4 p-4 shadow-sm", tone, className)}>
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
        "gap-0 rounded-lg border border-border border-l-4 p-0 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus-within:ring-2 focus-within:ring-ring",
        tone,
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
