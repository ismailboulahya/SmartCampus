import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { api } from "./api";
import { AuthError } from "@/components/auth/AuthFields";
import { Button } from "@/components/ui/button";

const FLOW = "smartcampus.microsoft.flow";

export function isMicrosoftCallback() {
  return window.location.pathname === "/login/oauth2/code/microsoft";
}

export async function finishMicrosoft() {
  const query = new URLSearchParams(window.location.search);
  // Retirer immédiatement le code à usage unique de l’historique.
  history.replaceState(null, "", "/connexion");
  const flow = sessionStorage.getItem(FLOW);
  sessionStorage.removeItem(FLOW);
  const code = query.get("code");
  const state = query.get("state");
  if (query.has("error")) throw new Error("Connexion Microsoft annulée ou refusée par votre établissement.");
  if (!flow || !code || !state) throw new Error("Connexion Microsoft expirée. Recommencez dans cet onglet.");
  return api("/microsoft/finish", { method: "POST", body: { code, state, flow } });
}

export async function loadSession(session) {
  const me = await api("/me", { token: session.token });
  return { token: session.token, me };
}

function MicrosoftLogo() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 19 19" className="shrink-0">
      <path fill="#f25022" d="M0 0h9v9H0z" />
      <path fill="#7fba00" d="M10 0h9v9h-9z" />
      <path fill="#00a4ef" d="M0 10h9v9H0z" />
      <path fill="#ffb900" d="M10 10h9v9h-9z" />
    </svg>
  );
}

/**
 * Bouton de connexion / inscription Microsoft (Entra). Masqué quand Microsoft
 * n'est pas configuré côté serveur : la connexion par mot de passe reste alors disponible.
 */
export default function Microsoft({ register = false, divider = false }) {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api("/microsoft/status", { signal: controller.signal })
      .then(setStatus)
      .catch(() => {
        if (!controller.signal.aborted) setStatus({ enabled: false });
      });
    return () => controller.abort();
  }, []);

  async function start() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { url, flow } = await api("/microsoft/start", { method: "POST" });
      sessionStorage.setItem(FLOW, flow);
      window.location.assign(url);
    } catch (err) {
      setBusy(false);
      setError(err.status ? err.message : "Autorisez le stockage de session et réessayez.");
    }
  }

  if (!status?.enabled) return null;

  return (
    <div className={divider ? "mt-5 grid gap-3" : "grid gap-3"}>
      {divider && (
        <div aria-hidden="true" className="flex items-center gap-3">
          <span className="h-px flex-1 bg-border" />
          <span className="text-xs text-muted-foreground">ou</span>
          <span className="h-px flex-1 bg-border" />
        </div>
      )}
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={start}
        className="h-12 w-full rounded-xl text-base font-medium"
      >
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <MicrosoftLogo />}
        {busy ? "Redirection…" : register ? "S’inscrire avec Microsoft" : "Se connecter avec Microsoft"}
      </Button>
      <p className="m-0 text-center text-xs text-muted-foreground">
        Étudiants et enseignants · Compte universitaire @usms.ma ou @usms.ac.ma
      </p>
      {error && <AuthError>{error}</AuthError>}
    </div>
  );
}
