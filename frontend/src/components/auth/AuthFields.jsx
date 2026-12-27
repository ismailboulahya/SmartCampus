import { useId, useState } from "react";
import { AlertTriangle, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Style unique des champs d'authentification (FRONTEND.md §7). */
export const authInputClass =
  "block h-12 w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 transition-colors placeholder:text-gray-400 focus:border-auth focus:outline-none focus:ring-2 focus:ring-auth/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-green-500 dark:focus:ring-green-500/20";

const labelClass = "text-sm font-medium text-gray-700 dark:text-slate-300";
const errorClass = "mt-1.5 text-xs font-medium text-red-500 dark:text-red-400";

/** Champ label + input + erreur liée par aria-describedby. */
export function AuthField({ label, id, name, error, className, ...props }) {
  const autoId = useId();
  const fieldId = id || autoId;
  const errorId = error ? fieldId + "-error" : undefined;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={fieldId} className={labelClass}>
        {label}
      </Label>
      <Input
        id={fieldId}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        className={cn(authInputClass, error && "border-red-300 focus:border-red-500 focus:ring-red-500/20", className)}
        {...props}
      />
      {error && (
        <p id={errorId} className={errorClass}>
          {error}
        </p>
      )}
    </div>
  );
}

/** Champ mot de passe avec bouton afficher / masquer, accessible au clavier. */
export function PasswordField({ label = "Mot de passe", id, name, error, className, ...props }) {
  const autoId = useId();
  const fieldId = id || autoId;
  const errorId = error ? fieldId + "-error" : undefined;
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={fieldId} className={labelClass}>
        {label}
      </Label>
      <div className="relative">
        <Input
          id={fieldId}
          name={name}
          type={show ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className={cn(
            authInputClass,
            "pr-12",
            error && "border-red-300 focus:border-red-500 focus:ring-red-500/20",
            className,
          )}
          {...props}
        />
        <button
          type="button"
          aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          aria-pressed={show}
          onClick={() => setShow((value) => !value)}
          className="absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-gray-400 transition-colors duration-150 hover:text-gray-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-auth dark:text-slate-500 dark:hover:text-slate-300"
        >
          {show ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      </div>
      {error && (
        <p id={errorId} className={errorClass}>
          {error}
        </p>
      )}
    </div>
  );
}

/** Bouton principal d'authentification : pleine largeur, vert forêt #1E7B37, spinner intégré. */
export function AuthSubmit({ busy = false, busyText = "En cours...", children, className }) {
  return (
    <Button
      type="submit"
      disabled={busy}
      className={cn(
        "h-12 w-full rounded-xl bg-auth py-3.5 text-base font-medium text-white shadow-lg shadow-green-500/25 transition-all duration-200 hover:bg-auth-hover motion-safe:active:scale-[0.98] disabled:bg-auth/60 disabled:opacity-100",
        className,
      )}
    >
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {busy ? busyText : children}
    </Button>
  );
}

/** Bandeau d'erreur en ligne des pages d'authentification. */
export function AuthError({ children, className }) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300",
        className,
      )}
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1">{children}</p>
    </div>
  );
}
