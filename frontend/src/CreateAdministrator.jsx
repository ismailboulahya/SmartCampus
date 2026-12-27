import { useState } from "react";
import { api } from "./api";
import { toast } from "sonner";
import { Loader2, UserPlus } from "lucide-react";
import ErrorState from "@/components/ErrorState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/FormField";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// Sert aussi à créer un technicien (SC-50) : même formulaire, autre adresse d'API et autre titre.
export default function CreateAdministrator({ token, endSession, onCreated,
  path = "/superadmin/administrateurs", title = "Créer un administrateur" }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function onOpenChange(next) {
    if (!next && busy) return;
    setOpen(next);
    if (next) {
      setError("");
      setNotice("");
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    for (const field of ["firstName", "lastName", "email"]) {
      if (typeof values[field] === "string") values[field] = values[field].trim();
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const account = await api(path, {
        method: "POST", token, body: values,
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
    <>
      <Button
        type="button"
        className="min-h-10 bg-brand-600 text-white hover:bg-brand-700"
        aria-haspopup="dialog"
        onClick={() => onOpenChange(true)}
      >
        <UserPlus className="size-4" aria-hidden="true" />
        {title}
      </Button>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          overlayClassName="bg-black/30 backdrop-blur-md supports-backdrop-filter:backdrop-blur-md"
          className="max-h-dvh overflow-y-auto max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-dvh max-sm:w-screen max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:content-start max-sm:rounded-none max-sm:ring-0 max-sm:p-5 sm:max-h-[85dvh] sm:max-w-md"
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
              <UserPlus className="size-5 shrink-0 text-brand-600" aria-hidden="true" />
              {title}
            </DialogTitle>
            <DialogDescription>
              Renseignez l’identité et l’adresse institutionnelle du nouveau compte.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} onChange={() => error && setError("")} className="grid gap-4">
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
            <Field label="Mot de passe du compte" hint="8 caractères minimum, 72 au maximum.">
              <Input name="password" required type="password" className="h-10"
                autoComplete="new-password" minLength={8} maxLength={72} />
            </Field>
            {error && <ErrorState compact message={error} />}
            {notice && <p role="status" className="m-0 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm">{notice}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" className="min-h-10" disabled={busy}
                onClick={() => onOpenChange(false)}>Annuler</Button>
              <Button type="submit" className="min-h-10" disabled={busy}>
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                {busy ? "Création…" : "Créer le compte"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
