import { useState } from "react";
import { api } from "@/api";
import { AuthError, AuthField, AuthSubmit } from "@/components/auth/AuthFields";

/** Étape « Associer mon application » : clé TOTP et code à six chiffres. */
export default function MfaSetup({ setup, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const result = await api("/inscriptions/mfa/activer", {
        method: "POST",
        body: { setupToken: setup.setupToken, code: String(values.code).trim() },
      });
      onDone(result.message);
    } catch (err) {
      setError(err instanceof TypeError ? "Connexion indisponible. Réessayez." : err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Ajoutez SmartCampus à votre application d’authentification avec cette clé ou ouvrez
        directement l’application.
      </p>
      <code className="block rounded-xl bg-muted px-3 py-2 font-mono text-sm break-all">
        {setup.manualKey}
      </code>
      <a
        href={setup.authenticatorUri}
        className="inline-block text-sm font-medium text-auth hover:text-auth-hover hover:underline"
      >
        Ouvrir l’application
      </a>
      <form onSubmit={submit} onChange={() => error && setError("")} className="space-y-5">
        <AuthField
          label="Code à six chiffres"
          name="code"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          autoComplete="one-time-code"
          required
          autoFocus
        />
        {error && <AuthError>{error}</AuthError>}
        <AuthSubmit busy={busy} busyText="Vérification…">
          Terminer mon inscription
        </AuthSubmit>
      </form>
    </div>
  );
}
