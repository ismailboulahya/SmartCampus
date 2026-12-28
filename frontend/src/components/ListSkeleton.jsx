import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Squelette de liste : lignes de tableau sur desktop, cartes sur mobile. */
export default function ListSkeleton({ rows = 5, className }) {
  return (
    <div role="status" aria-label="Chargement en cours" className={cn("grid gap-3", className)}>
      <span className="sr-only">Chargement en cours…</span>
      <div className="hidden gap-2 lg:grid">
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full rounded-lg" />
        ))}
      </div>
      <div className="grid gap-3 lg:hidden">
        {Array.from({ length: Math.min(rows, 3) }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
