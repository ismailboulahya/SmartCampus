import { useState } from "react";
import { Lock } from "lucide-react";
import { api } from "./api";
import Microsoft from "./Microsoft";
import AuthShell from "@/components/auth/AuthShell";
import { AuthError, AuthField, AuthSubmit, PasswordField } from "@/components/auth/AuthFields";

export default function Login({ onLogin, onForgot }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function login(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    body.email = typeof body.email === "string" ? body.email.trim() : body.email;
    setBusy(true);
    setError("");
    try {
      const session = await api("/login", { method: "POST", body });
      const me = await api("/me", { token: session.token });
      onLogin({ token: session.token, me });
    } catch (err) {
      setError(
        err.status === 401
          ? "Connexion refusée. Vérifiez vos identifiants et l’activation du compte."
          : err.message,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      icon={Lock}
      title="Connexion"
      subtitle="Connectez-vous à votre espace SmartCampus."
    >
      <form onSubmit={login} onChange={() => error && setError("")} className="space-y-5">
        <AuthField
          label="Adresse institutionnelle"
          name="email"
          type="email"
          placeholder="prenom.nom@usms.ac.ma"
          autoComplete="username"
          required
          autoFocus
        />
        <PasswordField
          label="Mot de passe"
          name="password"
          placeholder="Votre mot de passe"
          autoComplete="current-password"
          required
        />
        {error && <AuthError>{error}</AuthError>}
        <AuthSubmit busy={busy} busyText="Connexion...">
          Se connecter
        </AuthSubmit>
      </form>
      <Microsoft divider />
      <div className="mt-5 flex items-center justify-end">
        <a
          href="/mot-de-passe"
          className="text-sm font-medium text-auth hover:text-auth-hover hover:underline"
          onClick={(event) => {
            event.preventDefault();
            onForgot();
          }}
        >
          Mot de passe oublié ?
        </a>
      </div>
    </AuthShell>
  );
}
