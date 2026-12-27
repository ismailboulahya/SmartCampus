import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * Barre de filtres : en ligne sur desktop (lg+), bouton + Dialog sous lg.
 * `children` est rendu dans les deux emplacements : utilisez des contrôles contrôlés
 * (state React), sans id dupliqué.
 */
export default function FilterBar({ children, activeCount = 0, onClear, onApply, title = "Filtres", className }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className}>
      <div className="hidden lg:block">{children}</div>
      <div className="flex lg:hidden">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="relative min-h-[44px] min-w-[44px]"
          aria-label={title}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          {activeCount > 0 && (
            <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
              {activeCount}
            </span>
          )}
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
            <DialogDescription className="sr-only">
              Choisissez les filtres puis fermez la fenêtre.
            </DialogDescription>
          </DialogHeader>
          <div className={cn("grid gap-4")}>{children}</div>
          {(onClear || onApply) && (
            <div className="flex justify-between gap-2">
              {onClear && (
                <Button type="button" variant="ghost" size="sm" className="min-h-11 sm:min-h-9" onClick={onClear}>
                  Réinitialiser
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                className="ml-auto min-h-11 sm:min-h-9"
                onClick={() => {
                  onApply?.();
                  setOpen(false);
                }}
              >
                Appliquer
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
