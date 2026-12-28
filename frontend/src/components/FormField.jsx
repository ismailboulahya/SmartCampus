import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const EMPTY = "__empty__";

/** Groupe libellé + contrôle, avec aide ou erreur de champ sous le contrôle. */
export function Field({ label, htmlFor, hint, error, className, children }) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </Label>
      {children}
      {hint && <p className="m-0 text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p className="m-0 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Liste déroulante shadcn/Radix. `options` : [[valeur, libellé], ...].
 * La valeur vide affiche l'option `placeholder` (ou reste non choisie).
 */
export function SelectField({
  value,
  onChange,
  options,
  placeholder,
  disabled = false,
  required = false,
  name,
  id,
  className,
  ariaLabel,
}) {
  const current = value === undefined || value === null || value === "" ? EMPTY : String(value);
  return (
    <Select
      value={current}
      onValueChange={(next) => onChange(next === EMPTY ? "" : next)}
      disabled={disabled}
      required={required}
      name={name}
    >
      <SelectTrigger id={id} aria-label={ariaLabel} className={cn("h-10 w-full min-w-0 data-[size=default]:h-10", className)}>
        <SelectValue placeholder={placeholder || "Choisir"} />
      </SelectTrigger>
      <SelectContent>
        {placeholder && <SelectItem value={EMPTY}>{placeholder}</SelectItem>}
        {options.map(([optionValue, optionLabel]) => (
          <SelectItem key={optionValue} value={String(optionValue)}>
            {optionLabel}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
