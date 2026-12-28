import { useEffect, useState } from "react";
import { api } from "./api";
import { equipment } from "./roomEquipment";
import { campusDateTime, incidentPriorities, incidentStatus, incidentTypes } from "./incidentLabels";
import { toast } from "sonner";
import { FileWarning, History, Loader2, Send } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import ListSkeleton from "@/components/ListSkeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Field, SelectField } from "@/components/FormField";
import { statusTone } from "@/lib/status";
import { cn } from "@/lib/utils";

const emptyForm = { salleId: "", type: "EQUIPEMENT", equipement: "", priorite: "MOYEN", description: "" };

/** SC-41 : signaler un incident et suivre « Mes signalements ». */
export default function MyIncidents({ token, endSession, initialRoomId }) {
  const [items, setItems] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [form, setForm] = useState({ ...emptyForm, salleId: initialRoomId ? String(initialRoomId) : "" });
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState({});

  useEffect(() => {
    const controller = new AbortController();
    const options = { token, signal: controller.signal };
    setError("");
    Promise.all([api("/incidents", options), api("/salles", options)])
      .then(([mine, catalog]) => {
        if (!controller.signal.aborted) { setItems(mine); setRooms(catalog); }
      })
      .catch(err => {
        if (controller.signal.aborted) return;
        if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
        else setError(err.message);
      });
    return () => controller.abort();
  }, [token, revision, endSession]);

  function retry() {
    setError("");
    setItems(null);
    setRevision(n => n + 1);
  }

  const room = rooms.find(r => String(r.id) === form.salleId);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const reply = await api("/incidents", {
        method: "POST", token,
        body: { ...form, description: form.description.trim(), salleId: Number(form.salleId), equipement: form.equipement || null },
      });
      const ref = reply.incident.reference;
      toast.success(reply.doublon
        ? "Ce problème est déjà signalé (" + ref + ") et sera traité : inutile de le signaler à nouveau."
        : "Signalement " + ref + " enregistré. Vous recevrez un e-mail à chaque étape.");
      if (!reply.doublon) setForm({ ...emptyForm, salleId: form.salleId });
      setRevision(n => n + 1);
    } catch (err) {
      if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
      else { setError(err.message); toast.error(err.message); }
    } finally { setBusy(false); }
  }

  async function toggleHistory(id) {
    if (history[id]) { setHistory(h => ({ ...h, [id]: undefined })); return; }
    try {
      const entries = await api("/incidents/" + id + "/historique", { token });
      setHistory(h => ({ ...h, [id]: entries }));
    } catch (err) {
      if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
      else { setError(err.message); toast.error(err.message); }
    }
  }

  return <div className="grid gap-5">
    <PageHeader title="Signalements"
      subtitle="Une panne, un équipement abîmé ou un problème dans une salle ? Signalez-le : un administrateur le confie à un technicien et vous êtes prévenu à chaque étape." />
    {error && <ErrorState message={error} onRetry={retry} compact />}

    <Card className="gap-0 rounded-xl shadow-sm">
      <CardHeader className="border-b px-5 py-4">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <Send className="size-4 text-brand-600" aria-hidden="true" />Signaler un incident
        </CardTitle>
      </CardHeader>
      <CardContent className="px-5 py-5">
        <form className="grid gap-4" onSubmit={submit} onChange={() => setError("")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Salle">
              <SelectField required value={form.salleId}
                onChange={value => setForm({ ...form, salleId: value, equipement: "" })}
                placeholder="Choisir une salle"
                options={rooms.map(r => [r.id, r.nom + (r.batiment ? " · " + r.batiment : "")])} />
            </Field>
            <Field label="Type d’incident">
              <SelectField required value={form.type} onChange={value => setForm({ ...form, type: value })}
                options={Object.entries(incidentTypes)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Équipement concerné (facultatif)">
              <SelectField value={form.equipement} disabled={!room}
                onChange={value => setForm({ ...form, equipement: value })}
                placeholder="Aucun en particulier"
                options={(room?.equipements || []).map(key => [key, equipment[key] || key])} />
            </Field>
            <Field label="Priorité proposée">
              <SelectField required value={form.priorite} onChange={value => setForm({ ...form, priorite: value })}
                options={Object.entries(incidentPriorities)} />
            </Field>
          </div>
          <Field label="Description">
            <Textarea required minLength={10} maxLength={1000} rows={4} value={form.description}
              placeholder="Ex. : le vidéoprojecteur ne s’allume plus depuis ce matin."
              onChange={e => setForm({ ...form, description: e.target.value })} />
          </Field>
          <div>
            <Button type="submit" className="min-h-10" disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
              {busy ? "Envoi…" : "Envoyer le signalement"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>

    <h2 className="m-0 text-lg font-semibold">Mes signalements</h2>
    {items === null ? !error && <ListSkeleton rows={3} /> : items.length === 0
      ? <EmptyState icon={FileWarning} title="Aucun signalement pour l’instant."
        description="Signalez un incident avec le formulaire ci-dessus." />
      : <ul className="m-0 grid list-none gap-3 p-0">
        {items.map(i => <li key={i.id}
          className={cn("rounded-xl border border-l-4 bg-card shadow-sm", statusTone(i.statut).bar)}>
          <div className="grid gap-2 p-4">
            <p className="m-0 text-xs font-medium tracking-wider text-muted-foreground uppercase">{i.reference} · {campusDateTime(i.dateDeclaration)}</p>
            <h3 className="m-0 text-base font-semibold">{i.salle}{i.batiment && <span className="font-normal text-muted-foreground"> · {i.batiment}</span>}</h3>
            <p className="m-0 text-sm text-muted-foreground">{incidentTypes[i.type]}{i.equipement && " · " + (equipment[i.equipement] || i.equipement)}
              {" · Priorité : "}{incidentPriorities[i.priorite]}</p>
            <div className="flex flex-wrap gap-1.5">
              <StatusBadge value={i.statut} label={incidentStatus[i.statut]} />
              <StatusBadge value={i.priorite} />
            </div>
            <p className="m-0 text-sm">{i.description}</p>
            {i.motif && <p className="m-0 text-sm"><strong>{i.statut === "REJETE" ? "Motif : " : "Intervention : "}</strong>{i.motif}</p>}
            <div>
              <Button type="button" variant="ghost" size="sm" className="min-h-11 px-2 sm:min-h-9" onClick={() => toggleHistory(i.id)}>
                <History className="size-4" aria-hidden="true" />
                {history[i.id] ? "Masquer l’historique" : "Voir l’historique"}
              </Button>
            </div>
            {history[i.id] && <ul className="m-0 grid list-none gap-1.5 rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
              {history[i.id].map((h, n) => <li key={n}>
                {campusDateTime(h.dateAction)} · {incidentStatus[h.statut]}{h.note && " — " + h.note}</li>)}
            </ul>}
          </div>
        </li>)}
      </ul>}
  </div>;
}
