import { useState } from "react";
import { api } from "./api";
import { equipment } from "./roomEquipment";
import { toast } from "sonner";
import { Building2, DoorOpen, Loader2, Save } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import ConfirmDialog from "@/components/ConfirmDialog";
import ErrorState from "@/components/ErrorState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, SelectField } from "@/components/FormField";
import BuildingSelect from "./BuildingSelect";

export default function RoomEditor({ mode, room, token, cancel, done, endSession }) {
  const deleting = mode === "delete";
  const creating = mode === "create";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [accessiblePmr, setAccessiblePmr] = useState(String(room?.accessiblePmr ?? ""));
  const [validationRequise, setValidationRequise] = useState(String(room?.validationRequise ?? false));
  const [batiment, setBatiment] = useState(room?.batiment ?? "");

  function handleError(err) {
    if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
    else { setError(err.message); toast.error(err.message); }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!batiment) {
      setError("Choisissez un bâtiment de A à G.");
      return;
    }
    const form = new FormData(event.currentTarget);
    const body = {
      nom: form.get("nom").trim(), batiment,
      capacite: Number(form.get("capacite")), equipements: form.getAll("equipements"),
      accessiblePmr: accessiblePmr === "" ? null : accessiblePmr === "true",
      validationRequise: validationRequise === "true",
    };
    setBusy(true);
    setError("");
    try {
      const saved = await api(creating ? "/salles" : "/salles/" + room.id, {
        token, method: creating ? "POST" : "PUT", body,
      });
      done(saved);
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const saved = await api("/salles/" + room.id, { token, method: "DELETE" });
      done(saved);
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  }

  const title = deleting ? "Supprimer une salle" : creating ? "Ajouter une salle" : "Modifier la salle";

  if (deleting) {
    return <div className="mx-auto grid w-full max-w-3xl gap-5">
      <PageHeader title={title} subtitle={room?.nom} />
      <Card className="rounded-xl shadow-sm">
        <CardContent className="px-5 py-5 text-sm">
          <p className="m-0">Confirmer la suppression de <strong>{room.nom}</strong> ({room.batiment || "bâtiment à renseigner"}) ?</p>
          {error && <ErrorState compact message={error} className="mt-4" />}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="min-h-10" disabled={busy} onClick={cancel}>Annuler</Button>
          </div>
        </CardContent>
      </Card>
      <ConfirmDialog
        open
        onOpenChange={(open) => { if (!open && !busy) cancel(); }}
        title="Supprimer cette salle ?"
        description={"Confirmer la suppression de " + room.nom + " (" + (room.batiment || "bâtiment à renseigner") + ") ?"}
        confirmLabel="Confirmer la suppression"
        variant="destructive"
        busy={busy}
        onConfirm={remove}
      >
        {error && <ErrorState compact message={error} />}
      </ConfirmDialog>
    </div>;
  }

  return <div className="mx-auto grid w-full max-w-3xl gap-5">
    <PageHeader title={title} subtitle="Renseignez les informations de la salle, puis enregistrez." />
    <Card className="gap-0 rounded-xl shadow-sm">
      <CardHeader className="border-b px-5 py-4">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <DoorOpen className="size-4 text-brand-600" aria-hidden="true" />Informations de la salle
        </CardTitle>
      </CardHeader>
      <CardContent className="px-5 py-5">
        <form onSubmit={submit} className="grid gap-5">
          <fieldset className="grid gap-4">
            <legend className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
              <Building2 className="size-4 text-muted-foreground" aria-hidden="true" />Localisation et capacité
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Nom de la salle"
                hint={"Lettre du bâtiment, tiret et numéro (ex. " + (batiment || "A") + "-101)."}
              >
                <Input required minLength={3} maxLength={100} name="nom" defaultValue={room?.nom}
                  pattern={(batiment || "[A-G]") + "-[0-9]+"} placeholder={(batiment || "A") + "-101"}
                  title={"Format attendu : " + (batiment || "A") + "-101"} className="h-10" />
              </Field>
              <Field label="Bâtiment">
                <BuildingSelect token={token} value={batiment} onChange={setBatiment} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Capacité">
                <Input required type="number" min="1" max="2147483647" step="1" name="capacite"
                  defaultValue={room?.capacite} className="h-10" />
              </Field>
              <Field label="Accessibilité PMR">
                <SelectField value={accessiblePmr} onChange={setAccessiblePmr}
                  placeholder="À renseigner" options={[["true", "Accessible"], ["false", "Non accessible"]]} />
              </Field>
            </div>
          </fieldset>

          <fieldset className="grid gap-4 border-t pt-4">
            <legend className="text-sm font-semibold">Réservations</legend>
            <Field label="Réservations">
              <SelectField value={validationRequise} onChange={setValidationRequise} options={[
                ["false", "Confirmation immédiate (règles automatiques)"],
                ["true", "Soumises à validation administrative (amphithéâtre, laboratoire…)"],
              ]} />
            </Field>
          </fieldset>

          <fieldset className="grid gap-3 border-t pt-4">
            <legend className="text-sm font-semibold">Équipements</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2.5">
              {Object.entries(equipment).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="equipements" value={key} defaultChecked={room?.equipements?.includes(key)}
                    className="size-4 accent-brand-600" /> {label}
                </label>
              ))}
            </div>
          </fieldset>

          {error && <ErrorState compact message={error} />}
          <div className="flex flex-wrap gap-2 border-t pt-4">
            <Button type="submit" className="min-h-10" disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
              Enregistrer
            </Button>
            <Button type="button" variant="outline" className="min-h-10" disabled={busy} onClick={cancel}>Annuler</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  </div>;
}
