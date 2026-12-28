import { cn } from "@/lib/utils";

/** En-tête de page : titre, sous-titre, actions à droite sur desktop (FRONTEND.md §8). */
export default function PageHeader({ title, subtitle, actions, className }) {
  return (
    <div
      className={cn(
        "flex flex-col-reverse gap-4 lg:flex-row lg:items-center lg:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="mb-0 text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">{actions}</div>
      )}
    </div>
  );
}
