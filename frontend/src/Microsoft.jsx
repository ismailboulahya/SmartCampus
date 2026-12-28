import { useEffect, useState } from "react";
import { api } from "./api";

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

export default function Microsoft({ register = false }) {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api("/microsoft/status", { signal: controller.signal })
      .then(setStatus).catch(() => { if (!controller.signal.aborted) setStatus({ enabled: false }); });
    return () => controller.abort();
  }, []);

  async function start() {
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

  if (!status) return null;
  if (!status.enabled) return <p role="status">Connexion Microsoft indisponible. Réessayez plus tard.</p>;
  return (
    <div className="microsoft">
      <button type="button" className="secondary" disabled={busy} onClick={start}>
        <svg aria-hidden="true" width="19" height="19" viewBox="0 0 19 19">
          <path fill="#f25022" d="M0 0h9v9H0z"/><path fill="#7fba00" d="M10 0h9v9h-9z"/>
          <path fill="#00a4ef" d="M0 10h9v9H0z"/><path fill="#ffb900" d="M10 10h9v9h-9z"/>
        </svg>
        {busy ? "Redirection…" : register ? "S’inscrire avec Microsoft" : "Se connecter avec Microsoft"}
      </button>
      <small>Étudiants et enseignants · Compte universitaire @usms.ma ou @usms.ac.ma</small>
      {error && <p role="alert" className="notice error">{error}</p>}
    </div>
  );
}
