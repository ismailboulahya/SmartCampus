import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Puces des filtres actifs : chaque puce se retire, « Effacer tout » vide la liste. */
export default function FilterChips({ chips = [], onClearAll, className }) {
  if (!chips.length) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {chips.map((chip) => (
        <span
          key={chip.key ?? chip.label}
          className="inline-flex items-center gap-1 rounded-full border bg-muted/50 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground"
        >
          {chip.label}
          {chip.onRemove && (
            <button
              type="button"
              className="rounded-full p-0.5 hover:bg-muted hover:text-foreground"
              aria-label={"Retirer le filtre " + chip.label}
              onClick={chip.onRemove}
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          )}
        </span>
      ))}
      {onClearAll && (
        <button
          type="button"
          className="text-[11px] font-medium text-primary hover:underline"
          onClick={onClearAll}
        >
          Effacer tout
        </button>
      )}
    </div>
  );
}
