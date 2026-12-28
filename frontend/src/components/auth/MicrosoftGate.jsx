import { useEffect, useState } from "react";
import { Clock, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { api } from "@/api";
import { loadSession } from "@/Microsoft";
import AuthShell from "@/components/auth/AuthShell";
import { AuthError, AuthField, AuthSubmit, PasswordField } from "@/components/auth/AuthFields";
import MfaSetup from "@/components/auth/MfaSetup";
import { Button } from "@/components/ui/button";

function Loading({ title, subtitle }) {
  return (
    <AuthShell title={title} subtitle={subtitle}>
      <div role="status" className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin text-auth" aria-hidden="true" />
        Un instant…
      </div>
    </AuthShell>
  );
}

function BackButton({ onClick, disabled }) {
  return (
    <Button type="button" variant="outline" className="h-11 w-full rounded-xl" disabled={disabled} onClick={onClick}>
      Retour à la connexion
    </Button>
  );
}

/**
 * Suite du parcours Microsoft après le retour d’Entra : compte local à associer
 * (mot de passe actuel), second facteur à activer, dossier en attente, ou session ouverte.
 */
export default function MicrosoftGate({ state, onAuthenticated, onRegister, onCancel }) {
  const [result, setResult] = useState(state.result ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(state.error || "");

  useEffect(() => {
    if (state.result) setResult(state.result);
    if (state.error) setError(state.error);
  }, [state]);

  const step = result?.step;

  useEffect(() => {
    if (step === "REGISTER") {
      onRegister(result);
      return undefined;
    }
    if (step !== "AUTHENTICATED") return undefined;
    let active = true;
    setBusy(true);
    setError("");
    loadSession(result.session)
      .then((session) => {
        if (active) onAuthenticated(session);
      })
      .catch((err) => {
        if (active) {
          setBusy(false);
          setError(err instanceof TypeError ? "Connexion indisponible. Réessayez." : err.message);
        }
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  async function recover(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const next = await api("/microsoft/recover", {
        method: "POST",
        body: { proof: result.proof, password: values.password },
      });
      setResult(next);
      setBusy(false);
    } catch (err) {
      setBusy(false);
      setError(err instanceof TypeError ? "Connexion indisponible. Réessayez." : err.message);
    }
  }

  if (state.loading && !result) {
    return <Loading title="Connexion Microsoft" subtitle="Vérification de votre compte universitaire…" />;
  }

  if (!result) {
    return (
      <AuthShell title="Connexion Microsoft">
        <div className="space-y-4">
          {error && <AuthError>{error}</AuthError>}
          <BackButton onClick={onCancel} />
        </div>
      </AuthShell>
    );
  }

  if (step === "REGISTER") {
    return <Loading title="Inscription" subtitle="Préparation de votre dossier…" />;
  }

  if (step === "AUTHENTICATED") {
    return (
      <AuthShell title="Connexion Microsoft" subtitle="Ouverture de votre espace…">
        <div className="space-y-4">
          {error && <AuthError>{error}</AuthError>}
          {error ? <BackButton onClick={onCancel} /> : (
            <div role="status" className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
              <Loader2 className="size-5 animate-spin text-auth" aria-hidden="true" />
              Un instant…
            </div>
          )}
        </div>
      </AuthShell>
    );
  }

  if (step === "RECOVER") {
    return (
      <AuthShell
        icon={KeyRound}
        title="Associer votre compte Microsoft"
        subtitle="Un compte local existe déjà pour cette adresse. Saisissez son mot de passe pour le lier à Microsoft."
      >
        <form onSubmit={recover} onChange={() => error && setError("")} className="space-y-5">
          <AuthField
            label="Adresse institutionnelle"
            type="email"
            value={result.email}
            readOnly
            className="bg-muted text-muted-foreground"
          />
          <PasswordField
            label="Mot de passe actuel"
            name="password"
            autoComplete="current-password"
            required
            autoFocus
          />
          {error && <AuthError>{error}</AuthError>}
          <div className="space-y-2">
            <AuthSubmit busy={busy} busyText="Association…">
              Associer mon compte
            </AuthSubmit>
            <BackButton onClick={onCancel} disabled={busy} />
          </div>
        </form>
      </AuthShell>
    );
  }

  if (step === "MFA") {
    return (
      <AuthShell
        icon={ShieldCheck}
        title="Associer mon application"
        subtitle={result.email ? "Activez la double authentification pour " + result.email : undefined}
      >
        <MfaSetup
          setup={result.setup}
          onDone={(message) => {
            setError("");
            setResult({ step: "PENDING", email: result.email, message });
          }}
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      icon={Clock}
      title="Compte en attente de validation"
      subtitle={result.email}
    >
      <div className="space-y-4">
        <p
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {result.message || "Votre dossier est complet. Un administrateur doit valider votre compte avant la première connexion."}
        </p>
        <BackButton onClick={onCancel} />
      </div>
    </AuthShell>
  );
}
