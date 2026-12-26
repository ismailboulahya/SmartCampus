import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const accents = {
  primary: "border-l-brand-600",
  success: "border-l-status-success-bar",
  warning: "border-l-status-warning-bar",
  info: "border-l-status-info-bar",
  danger: "border-l-status-danger-bar",
  neutral: "border-l-status-neutral-bar",
};

/** Carte statistique : bord gauche 4px, libellé en capitales, valeur 24px (FRONTEND.md §8). */
export default function StatCard({ label, value, icon: Icon, accent = "primary", action, className }) {
  return (
    <Card
      className={cn(
        "gap-0 rounded-lg border border-border border-l-4 p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md",
        accents[accent] || accents.primary,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
          {label}
        </span>
        {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
      </div>
      <div className="mt-2 text-2xl font-bold tracking-tight">{value}</div>
      {action && <div className="mt-3">{action}</div>}
    </Card>
  );
}
