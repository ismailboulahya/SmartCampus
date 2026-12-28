import { useEffect, useState } from "react";
import { api } from "./api";
import { equipment } from "./roomEquipment";
import { campusDateTime, incidentPriorities, incidentStatus, incidentTypes } from "./incidentLabels";
import { toast } from "sonner";
import { CheckCircle2, History, Loader2, PlayCircle, Wrench } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import ListSkeleton from "@/components/ListSkeleton";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field } from "@/components/FormField";
import { statusTone } from "@/lib/status";
import { cn } from "@/lib/utils";

/** SC-51 : « Mes interventions » — le technicien commence puis résout les incidents qui lui sont assignés. */
export default function TechnicianInterventions({ token, endSession }) {
  const [items, setItems] = useState(null);
  const [revision, setRevision] = useState(0);
  const [resolving, setResolving] = useState(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState({});
  const [acting, setActing] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    api("/technicien/interventions", { token, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setItems(data); })
      .catch(err => {
        if (controller.signal.aborted) return;
        if (err.status === 401 || err.status === 403) endSession("Votre session a expiré. Reconnectez-vous.");
        else setError(err.message);
      });
    return () => controller.abort();
  }, [token, revision, endSession]);

  function retry() {
    setError("");
    setItems(null);
    setRevision(n => n + 1);
  }

  async function act(request, message, id) {
    setBusy(true);
    setActing(id);
    setError("");
    try {
      await request();
      toast.success(message);
      setResolving(null);
      setNote("");
      setRevision(n => n + 1);
    } catch (err) {
      if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
      else { setError(err.message); toast.error(err.message); }
    } finally { setBusy(false); setActing(null); }
  }

  async function toggleHistory(id) {
    if (history[id]) { setHistory(h => ({ ...h, [id]: undefined })); return; }
    try {
      const entries = await api("/technicien/interventions/" + id + "/historique", { token });
      setHistory(h => ({ ...h, [id]: entries }));
    } catch (err) { setError(err.message); toast.error(err.message); }
  }

  const open = items?.filter(i => i.statut === "SIGNALE" || i.statut === "EN_COURS") ?? [];
  const closed = items?.filter(i => i.statut !== "SIGNALE" && i.statut !== "EN_COURS") ?? [];

  const card = i => <li key={i.id}
    className={cn("rounded-xl border border-l-4 bg-card shadow-sm", statusTone(i.statut).bar)}>
    <div className="grid gap-2.5 p-4">
      <p className="m-0 text-xs font-medium tracking-wider text-muted-foreground uppercase">{i.reference} · signalé le {campusDateTime(i.dateDeclaration)}</p>
      <h3 className="m-0 text-base font-semibold">{i.salle}{i.batiment && <span className="font-normal text-muted-foreground"> · {i.batiment}</span>}</h3>
      <p className="m-0 text-sm text-muted-foreground">{incidentTypes[i.type]}{i.equipement && " · " + (equipment[i.equipement] || i.equipement)}
        {" · Priorité : "}{incidentPriorities[i.priorite]}</p>
      <div className="flex flex-wrap gap-1.5">
        <StatusBadge value={i.statut} label={incidentStatus[i.statut]} />
        <StatusBadge value={i.priorite} />
      </div>
      <p className="m-0 text-sm">{i.description}</p>
      {i.motif && <p className="m-0 text-sm"><strong>Intervention : </strong>{i.motif}</p>}
      <div className="mt-1 flex flex-wrap gap-2">
        {i.statut === "SIGNALE" && <Button className="min-h-11 flex-1 sm:flex-none" disabled={busy}
          onClick={() => act(() => api("/technicien/interventions/" + i.id + "/prise-en-charge", { method: "POST", token }),
            "Intervention " + i.reference + " commencée.", i.id)}>
          {busy && acting === i.id ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <PlayCircle className="size-4" aria-hidden="true" />}
          Commencer l’intervention
        </Button>}
        {i.statut === "EN_COURS" && <Button className="min-h-11 flex-1 sm:flex-none" disabled={busy}
          onClick={() => { setResolving(i); setNote(""); setActing(null); }}>
          <CheckCircle2 className="size-4" aria-hidden="true" />Déclarer résolu
        </Button>}
        <Button variant="outline" className="min-h-11" disabled={busy} onClick={() => toggleHistory(i.id)}>
          <History className="size-4" aria-hidden="true" />
          {history[i.id] ? "Masquer l’historique" : "Historique"}
        </Button>
      </div>
      {history[i.id] && <ul className="m-0 grid list-none gap-1.5 rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
        {history[i.id].map((h, n) => <li key={n}>
          {campusDateTime(h.dateAction)} · {incidentStatus[h.statut]}{h.note && " — " + h.note}</li>)}
      </ul>}
    </div>
  </li>;

  return <div className="grid gap-5">
    <PageHeader title="Mes interventions"
      subtitle="Les plus urgentes d’abord. Commencez l’intervention quand vous la prenez en main, puis déclarez-la résolue en décrivant ce qui a été fait : le déclarant est prévenu à chaque étape." />
    {error && <ErrorState message={error} onRetry={retry} compact />}
    {items === null ? !error && <ListSkeleton rows={3} /> : <>
      {open.length === 0
        ? <EmptyState icon={Wrench} title="Aucune intervention en attente." />
        : <ul className="m-0 grid list-none gap-3 p-0">{open.map(card)}</ul>}
      {closed.length > 0 && <div className="mt-2 grid gap-3">
        <h2 className="m-0 text-lg font-semibold">Terminées</h2>
        <ul className="m-0 grid list-none gap-3 p-0">{closed.map(card)}</ul>
      </div>}
    </>}

    <Dialog open={resolving != null} onOpenChange={(value) => { if (!value && !busy) setResolving(null); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        {resolving && <>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Déclarer résolu · {resolving.reference}</DialogTitle>
            <DialogDescription>{resolving.salle}{resolving.batiment && " · " + resolving.batiment}</DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={e => {
            e.preventDefault();
            if (busy) return;
            act(() => api("/technicien/interventions/" + resolving.id + "/resolution", { method: "POST", token, body: { note: note.trim() } }),
              resolving.reference + " déclaré résolu. Le déclarant est prévenu.", resolving.id);
          }}>
            <Field label="Ce qui a été fait (communiqué au déclarant)">
              <Textarea required maxLength={500} rows={3} value={note} placeholder="Ex. : lampe du vidéoprojecteur remplacée."
                onChange={e => setNote(e.target.value)} />
            </Field>
            {error && <ErrorState compact message={error} />}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" className="min-h-10" disabled={busy}>
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Confirmer la résolution
              </Button>
              <Button type="button" variant="outline" className="min-h-10" disabled={busy} onClick={() => setResolving(null)}>Annuler</Button>
            </div>
          </form>
        </>}
      </DialogContent>
    </Dialog>
  </div>;
}
