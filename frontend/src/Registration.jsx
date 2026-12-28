import { useState } from "react";
import { CircleCheck, MailCheck, ShieldCheck, UserPlus } from "lucide-react";
import { api } from "./api";
import Microsoft from "./Microsoft";
import AuthShell from "@/components/auth/AuthShell";
import MfaSetup from "@/components/auth/MfaSetup";
import { AuthError, AuthField, AuthSubmit, PasswordField } from "@/components/auth/AuthFields";
import { cn } from "@/lib/utils";

function Field({ label, ...props }) {
  return <AuthField label={label} required maxLength={255} {...props} />;
}

function Password({ fresh = false }) {
  return (
    <PasswordField
      label="Mot de passe"
      name="password"
      autoComplete={fresh ? "new-password" : "current-password"}
      minLength={fresh ? 8 : undefined}
      maxLength={72}
    />
  );
}

function RequestForm({ onSubmit, button, children }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    for (const key of Object.keys(values)) {
      if (typeof values[key] === "string" && key !== "password" && key !== "confirmation") {
        values[key] = values[key].trim();
      }
    }
    setBusy(true);
    setError("");
    try {
      await onSubmit(values);
      form.reset();
    } catch (err) {
      setError(err instanceof TypeError ? "Connexion indisponible. Réessayez." : err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} onChange={() => error && setError("")} className="space-y-5">
      {children}
      {error && <AuthError>{error}</AuthError>}
      <AuthSubmit busy={busy} busyText="En cours…">
        {button}
      </AuthSubmit>
    </form>
  );
}

function Signup({ onSetup, microsoft }) {
  const [role, setRole] = useState("STUDENT");
  async function register({
    firstName,
    lastName,
    cne,
    filiere,
    matricule,
    departement,
  }) {
    const profile =
      role === "STUDENT"
        ? { studentProfile: { cne, filiere } }
        : { teacherProfile: { matricule, departement } };
    const setup = await api("/inscriptions", {
      method: "POST",
      body: { role, email: microsoft.email, proof: microsoft.proof, firstName, lastName, ...profile },
    });
    onSetup(setup);
  }
  return (
    <RequestForm onSubmit={register} button="Créer mon compte">
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-gray-700 dark:text-slate-300">
          Profil universitaire
        </legend>
        <div className="grid grid-cols-2 gap-3">
          {[
            ["STUDENT", "Étudiant"],
            ["TEACHER", "Enseignant"],
          ].map(([value, name]) => (
            <label
              key={value}
              className={cn(
                "flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors",
                role === value
                  ? "border-auth bg-auth/5 text-foreground"
                  : "border-border text-muted-foreground hover:border-auth/40",
              )}
            >
              <input
                type="radio"
                name="role"
                value={value}
                checked={role === value}
                onChange={() => setRole(value)}
                className="size-4 accent-auth"
              />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Prénom" name="firstName" autoComplete="given-name" />
        <Field label="Nom" name="lastName" autoComplete="family-name" />
      </div>
      <Field
        label="Adresse institutionnelle"
        type="email"
        value={microsoft.email}
        readOnly
        className="bg-muted text-muted-foreground"
      />
      <div className="grid grid-cols-2 gap-3" key={role}>
        {role === "STUDENT" ? (
          <>
            <Field label="CNE" name="cne" />
            <Field label="Filière" name="filiere" />
          </>
        ) : (
          <>
            <Field label="Matricule" name="matricule" />
            <Field label="Département" name="departement" />
          </>
        )}
      </div>
    </RequestForm>
  );
}

function StepList({ steps, current }) {
  return (
    <ol className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2" aria-label="Étapes de l’inscription">
      {steps.map((label, index) => {
        const complete = index < current;
        const active = index === current;
        return (
          <li
            key={label}
            aria-current={active ? "step" : undefined}
            className="flex items-center gap-2"
          >
            <span
              aria-hidden="true"
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                complete
                  ? "border-auth bg-auth text-white"
                  : active
                    ? "border-auth text-auth"
                    : "border-muted-foreground/40 text-muted-foreground",
              )}
            >
              {complete ? "✓" : index + 1}
            </span>
            <span
              className={cn(
                "text-xs font-medium",
                complete || active ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const titles = {
  register: "Créer mon compte",
  sent: "Consultez votre messagerie",
  confirm: "Vérifier mon adresse",
  mfa: "Associer mon application",
  done: "Dossier complet",
};

const subtitles = {
  register: "Étudiant ou enseignant : demandez la création de votre compte.",
  confirm: "Confirmez le mot de passe choisi à l’inscription.",
};

const icons = {
  register: UserPlus,
  sent: MailCheck,
  confirm: MailCheck,
  mfa: ShieldCheck,
  done: CircleCheck,
};

export default function Registration({ initialToken, microsoft }) {
  const [stage, setStage] = useState(initialToken ? "confirm" : "register");
  const [setup, setSetup] = useState(null);
  const [message, setMessage] = useState("");
  const emailStage = stage === "confirm" || stage === "sent";
  const steps = emailStage
    ? ["Adresse institutionnelle", "Double authentification"]
    : ["Profil universitaire", "Double authentification"];
  const current = stage === "mfa" ? 1 : stage === "done" ? 2 : 0;
  function sent(text) {
    setSetup(null);
    setMessage(text);
    setStage("sent");
  }
  function prepared(result) {
    setSetup(result);
    setStage("mfa");
  }
  async function confirm({ password }) {
    const result = await api("/inscriptions/email/confirmer", {
      method: "POST",
      body: { token: initialToken, password },
    });
    prepared(result);
  }
  function activated(text) {
    setMessage(text);
    setSetup(null);
    setStage("done");
  }
  return (
    <AuthShell
      icon={icons[stage]}
      title={titles[stage]}
      subtitle={
        stage === "register" && !microsoft
          ? "L’inscription se fait avec votre compte Microsoft universitaire."
          : subtitles[stage]
      }
      maxWidth="lg:max-w-2xl"
    >
      <div key={stage}>
        <StepList steps={steps} current={current} />
        {stage === "register" && (microsoft ? (
          <Signup onSetup={prepared} microsoft={microsoft} />
        ) : (
          <div className="space-y-1">
            <p className="m-0 text-sm text-muted-foreground">
              Créez votre compte avec votre adresse universitaire Microsoft. Vous compléterez
              ensuite votre profil et activerez la double authentification.
            </p>
            <Microsoft register />
          </div>
        ))}
        {stage === "confirm" && (
          <RequestForm onSubmit={confirm} button="Confirmer mon adresse">
            <Password />
          </RequestForm>
        )}
        {stage === "mfa" && <MfaSetup setup={setup} onDone={activated} />}
        {(stage === "sent" || stage === "done") && (
          <p
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            {message}
          </p>
        )}
        {!microsoft && stage !== "done" && (
          <details className="mt-8 rounded-xl border border-border p-4">
            <summary className="cursor-pointer text-sm font-medium text-primary">
              Recevoir un nouveau lien
            </summary>
            <div className="mt-4">
              <RequestForm
                button="Renvoyer le lien"
                onSubmit={async (body) => {
                  const result = await api("/inscriptions/email/renvoyer", { method: "POST", body });
                  sent(result.message);
                }}
              >
                <Field label="Adresse institutionnelle" name="email" type="email" autoComplete="email" />
                <Password />
              </RequestForm>
            </div>
          </details>
        )}
      </div>
    </AuthShell>
  );
}
