import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Pagination : « Page X / Y », boutons Précédent / Suivant (FRONTEND.md §8). */
export default function Pagination({ page, pageCount, total, onChange, className }) {
  const current = page + 1;
  const pages = Math.max(1, pageCount);
  return (
    <nav
      aria-label="Pagination"
      className={cn(
        "flex items-center justify-between gap-3 border-t px-4 py-3",
        className,
      )}
    >
      <p className="text-xs text-muted-foreground">
        {typeof total === "number" ? total + (total === 1 ? " résultat" : " résultats") : "Page " + current}
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-10 text-xs sm:min-h-8"
          disabled={page <= 0}
          onClick={() => onChange(page - 1)}
        >
          Précédent
        </Button>
        <span className="text-xs text-muted-foreground" aria-live="polite" aria-current="page">
          Page {current} / {pages}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-10 text-xs sm:min-h-8"
          disabled={current >= pages}
          onClick={() => onChange(page + 1)}
        >
          Suivant
        </Button>
      </div>
    </nav>
  );
}
