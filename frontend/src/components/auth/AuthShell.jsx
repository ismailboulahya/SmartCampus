import { cn } from "@/lib/utils";
import ThemeToggle from "@/components/ThemeToggle";

/**
 * Coque des pages d'authentification (FRONTEND.md §7) :
 * fond à halos et grille animée, carte centrée à partir de lg, plein écran en dessous.
 */
export default function AuthShell({ icon: Icon, title, subtitle, maxWidth = "lg:max-w-md", children, footer }) {
  return (
    <div className="relative flex min-h-[calc(100dvh-4rem)] w-full items-center justify-center">
      <div aria-hidden="true" className="auth-bg fixed inset-0 z-0 overflow-hidden">
        <div className="auth-glow absolute inset-0" />
        <div className="auth-grid absolute inset-0" />
      </div>

      <div className="absolute top-4 right-4 z-20 lg:top-6 lg:right-6">
        <ThemeToggle
          size="icon"
          className="size-9 min-h-0 min-w-0 rounded-lg border border-border bg-background hover:bg-muted lg:size-9"
        />
      </div>

      <div className={cn("relative z-10 flex min-h-[calc(100dvh-4rem)] w-full items-center lg:min-h-0 lg:px-4 lg:py-10", maxWidth)}>
        <section className="w-full bg-transparent p-6 sm:p-10 lg:rounded-2xl lg:border lg:border-slate-200 lg:bg-white lg:p-8 lg:shadow-xl lg:shadow-slate-200/50 lg:dark:border-slate-800 lg:dark:bg-slate-900 lg:dark:shadow-none">
          {Icon && (
            <div className="mb-6 flex justify-center">
              <div className="flex size-20 items-center justify-center rounded-2xl bg-gradient-to-br from-auth to-auth-hover shadow-md shadow-green-500/20">
                <Icon className="size-7 text-white" aria-hidden="true" />
              </div>
            </div>
          )}
          <h1 className="mb-0 text-center text-2xl font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1.5 text-center text-sm text-muted-foreground">{subtitle}</p>
          )}
          <div className="mt-7">{children}</div>
          {footer && <div className="mt-8 text-center text-xs text-muted-foreground">{footer}</div>}
        </section>
      </div>
    </div>
  );
}
