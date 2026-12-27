import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Bandeau d'erreur avec bouton « Réessayer » optionnel. */
export default function ErrorState({ message, onRetry, compact = false, className }) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300",
        compact ? "py-3" : "py-4",
        className,
      )}
    >
      <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm font-medium">{message}</p>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-10 gap-1.5 border-red-300 text-red-700 hover:bg-red-100 sm:min-h-8 dark:border-red-800 dark:text-red-300"
          onClick={onRetry}
        >
          <RotateCw className="size-3.5" aria-hidden="true" />
          Réessayer
        </Button>
      )}
    </div>
  );
}
