import { useState } from "react";
import { api } from "./api";
import { toast } from "sonner";
import { ChevronDown, Loader2, UserPlus } from "lucide-react";
import ErrorState from "@/components/ErrorState";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/FormField";

// Sert aussi à créer un technicien (SC-50) : même formulaire, autre adresse d'API et autre titre.
export default function CreateAdministrator({ token, endSession, onCreated,
  path = "/superadmin/administrateurs", title = "Créer un administrateur" }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const account = await api(path, {
        method: "POST", token, body: Object.fromEntries(new FormData(form)),
      });
      const message = "Compte créé pour " + account.email + ". Après vérification de son adresse et activation du second facteur, approuvez son dossier dans les inscriptions à traiter.";
      form.reset();
      setNotice(message);
      toast.success("Compte créé pour " + account.email + ".");
      onCreated();
    } catch (err) {
      if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
      else { setError(err.message); toast.error(err.message); }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="gap-0 rounded-xl shadow-sm">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-5 py-4 text-base font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex items-center gap-2">
            <UserPlus className="size-4 text-brand-600" aria-hidden="true" />
            {title}
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <form onSubmit={submit} className="grid gap-4 border-t px-5 py-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Prénom">
              <Input name="firstName" required maxLength={255} className="h-10" autoComplete="given-name" />
            </Field>
            <Field label="Nom">
              <Input name="lastName" required maxLength={255} className="h-10" autoComplete="family-name" />
            </Field>
          </div>
          <Field label="Adresse institutionnelle">
            <Input name="email" required type="email" maxLength={255} className="h-10" autoComplete="email" />
          </Field>
          <Field label="Mot de passe du compte">
            <Input name="password" required type="password" className="h-10"
              autoComplete="new-password" minLength={8} maxLength={72} />
          </Field>
          {error && <ErrorState compact message={error} />}
          {notice && <p role="status" className="m-0 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm">{notice}</p>}
          <div>
            <Button type="submit" className="min-h-10" disabled={busy}>
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {busy ? "Création…" : "Créer le compte"}
            </Button>
          </div>
        </form>
      </details>
    </Card>
  );
}
