import { cn } from "@/lib/utils";
import { statusLabel, statusTones, statusTone } from "@/lib/status";

/**
 * Pastille de statut : point coloré + libellé texte + fond teinté.
 * Le statut n'est jamais porté par la couleur seule.
 */
export default function StatusBadge({ value, label, className }) {
  const tone = statusTones[value] || statusTone(value);
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        tone.badge,
        className,
      )}
    >
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", tone.dot)} />
      {label ?? statusLabel(value)}
    </span>
  );
}
