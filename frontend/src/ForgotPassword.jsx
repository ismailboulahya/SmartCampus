import { useState } from "react";
import { KeyRound, Mail } from "lucide-react";
import { api } from "./api";
import AuthShell from "@/components/auth/AuthShell";
import { AuthError, AuthField, AuthSubmit, PasswordField } from "@/components/auth/AuthFields";
import { Button } from "@/components/ui/button";

/**
 * Mot de passe oublié : sans jeton, on demande le lien par courriel ;
 * avec le jeton du lien (après #), on choisit le nouveau mot de passe.
 */
export default function ForgotPassword({ token, done, back }) {
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (token && values.password !== values.confirmation) {
      setError("Les deux mots de passe ne sont pas identiques.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (token) {
        const reply = await api("/mot-de-passe/reinitialiser", {
          method: "POST", body: { token, password: values.password },
        });
        done(reply.message);
      } else {
        const reply = await api("/mot-de-passe/oubli", { method: "POST", body: { email: values.email.trim() } });
        setSent(reply.message);
      }
    } catch (err) {
      setError(err instanceof TypeError ? "Connexion indisponible. Réessayez." : err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      icon={token ? KeyRound : Mail}
      title={token ? "Nouveau mot de passe" : "Mot de passe oublié"}
      subtitle={token ? "Choisissez un nouveau mot de passe pour votre compte." : undefined}
    >
      {sent ? (
        <div className="space-y-4">
          <p
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            {sent}
          </p>
          <p className="text-sm text-muted-foreground">
            Le lien est valable 30 minutes et ne sert qu’une fois. Pensez à vérifier vos courriers indésirables.
          </p>
          <Button type="button" variant="outline" className="h-11 w-full rounded-xl" onClick={back}>
            Retour à la connexion
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} onChange={() => setError("")} className="space-y-5">
          {token ? (
            <>
              <PasswordField
                label="Nouveau mot de passe"
                name="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
                autoFocus
              />
              <PasswordField
                label="Confirmer le mot de passe"
                name="confirmation"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
              />
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Indiquez votre adresse institutionnelle : nous vous enverrons un lien pour choisir un nouveau mot de passe.
              </p>
              <AuthField
                label="Adresse institutionnelle"
                name="email"
                type="email"
                autoComplete="username"
                required
                maxLength={255}
                autoFocus
              />
            </>
          )}
          {error && <AuthError>{error}</AuthError>}
          <div className="space-y-2">
            <AuthSubmit busy={busy} busyText="En cours…">
              {token ? "Enregistrer le mot de passe" : "Recevoir le lien"}
            </AuthSubmit>
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full rounded-xl"
              disabled={busy}
              onClick={back}
            >
              Retour à la connexion
            </Button>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
