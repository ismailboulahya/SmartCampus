import { useEffect, useState } from "react";
import { api } from "./api";
import { equipment } from "./roomEquipment";
import { campusDateTime, incidentPriorities, incidentStatus, incidentTypes } from "./incidentLabels";
import { periodLabel } from "./RoomTimetable";
import { toast } from "sonner";
import { History, Loader2, RefreshCw, TriangleAlert, Wrench } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import FilterBar from "@/components/FilterBar";
import ResponsiveList from "@/components/ResponsiveList";
import StatusBadge from "@/components/StatusBadge";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import ListSkeleton from "@/components/ListSkeleton";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, SelectField } from "@/components/FormField";
import { statusTone } from "@/lib/status";

/** SC-42 : l'administrateur trie, assigne, rejette et suit les incidents. */
export default function AdminIncidents({ token, endSession }) {
  const [filter, setFilter] = useState("");
  const [rows, setRows] = useState(null);
  const [technicians, setTechnicians] = useState([]);
  const [revision, setRevision] = useState(0);
  const [decision, setDecision] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [history, setHistory] = useState(null);

  useEffect(() => {
    const aborter = new AbortController();
    const options = { token, signal: aborter.signal };
    setRows(null);
    setError("");
    Promise.all([api("/admin/incidents" + (filter ? "?statut=" + filter : ""), options), api("/admin/techniciens", options)])
      .then(([data, techs]) => { if (!aborter.signal.aborted) { setRows(data); setTechnicians(techs); } })
      .catch(err => {
        if (aborter.signal.aborted) return;
        if (err.status === 401 || err.status === 403) endSession("Votre accès a expiré. Reconnectez-vous.");
        else setError(err.message);
      });
    return () => aborter.abort();
  }, [filter, revision, token, endSession]);

  function retry() {
    setError("");
    setRevision(n => n + 1);
  }

  async function choose(row, action) {
    setDecision({ row, action, technicienId: technicians.find(t => t.email === row.technicien)?.id ?? "",
      priorite: row.priorite, note: "", affected: null });
    setDialogError("");
    // SC-43 : l'administrateur voit les réservations touchées avant de confirmer le blocage.
    if (action === "block") {
      try {
        const affected = await api("/admin/incidents/" + row.id + "/blocage", { token });
        setDecision(d => d && d.row.id === row.id ? { ...d, affected } : d);
      } catch (err) {
        if (err.status === 401 || err.status === 403) endSession("Votre accès a expiré. Reconnectez-vous.");
        else { setDialogError(err.message); toast.error(err.message); setDecision(d => d && d.row.id === row.id ? { ...d, affected: [] } : d); }
      }
    }
  }

  async function reopen(row) {
    setBusy(true);
    setError("");
    try {
      const updated = await api("/admin/incidents/" + row.id + "/reouverture", { method: "POST", token });
      toast.success(updated.reference + " · salle " + updated.salle + " rouverte : elle est de nouveau réservable.");
      setRevision(n => n + 1);
    } catch (err) {
      if (err.status === 401 || err.status === 403) endSession("Votre accès a expiré. Reconnectez-vous.");
      else { setError(err.message); toast.error(err.message); }
    } finally { setBusy(false); }
  }

  async function confirm(event) {
    if (event) event.preventDefault();
    if (busy) return;
    const { row, action } = decision;
    setBusy(true);
    setDialogError("");
    try {
      const updated = action === "assign"
        ? await api("/admin/incidents/" + row.id + "/assignation", { method: "PUT", token,
            body: { technicienId: Number(decision.technicienId), priorite: decision.priorite } })
        : action === "block"
        ? await api("/admin/incidents/" + row.id + "/blocage", { method: "POST", token })
        : await api("/admin/incidents/" + row.id + "/rejet", { method: "POST", token, body: { note: decision.note.trim() } });
      toast.success(updated.reference + " · " + (action === "assign" ? "assigné à " + updated.technicien
        : action === "block" ? "salle " + updated.salle + " bloquée jusqu’à réparation"
          + (decision.affected?.length ? " ; " + decision.affected.length + " réservation(s) annulée(s), titulaires prévenus" : "")
        : incidentStatus[updated.statut]));
      setDecision(null);
      setRevision(n => n + 1);
    } catch (err) {
      if (err.status === 401 || err.status === 403) endSession("Votre accès a expiré. Reconnectez-vous.");
      else { setDialogError(err.message); toast.error(err.message); }
    } finally { setBusy(false); }
  }

  async function showHistory(row) {
    if (history?.id === row.id) { setHistory(null); return; }
    try {
      setHistory({ id: row.id, reference: row.reference, entries: await api("/admin/incidents/" + row.id + "/historique", { token }) });
    } catch (err) {
      if (err.status === 401 || err.status === 403) endSession("Votre accès a expiré. Reconnectez-vous.");
      else { setError(err.message); toast.error(err.message); }
    }
  }

  const actions = (row) => <div className="flex flex-wrap gap-2 lg:justify-end">
    {(row.statut === "SIGNALE" || row.statut === "EN_COURS") && <>
      <Button size="sm" variant="outline" className="min-h-9" disabled={busy} onClick={() => choose(row, "assign")}>
        {row.technicien ? "Réassigner" : "Assigner"}</Button>
      <Button size="sm" variant="outline" className="min-h-9" disabled={busy} onClick={() => choose(row, "reject")}>Rejeter</Button>
      {!row.salleBloquee && <Button size="sm" variant={row.priorite === "CRITIQUE" ? "default" : "outline"} className="min-h-9"
        disabled={busy} onClick={() => choose(row, "block")}>Bloquer la salle</Button>}
    </>}
    {row.salleBloquee && <Button size="sm" className="min-h-9" disabled={busy} onClick={() => reopen(row)}>Rouvrir la salle</Button>}
    <Button size="sm" variant="ghost" className="min-h-9" disabled={busy} onClick={() => showHistory(row)}>
      <History className="size-4" aria-hidden="true" />{history?.id === row.id ? "Masquer" : "Historique"}</Button>
  </div>;

  return <div className="grid gap-5">
    <PageHeader title="Incidents"
      subtitle="Les plus urgents d’abord. Confirmez la priorité et assignez un technicien, ou rejetez un signalement (doublon, faux problème) en indiquant le motif au déclarant. Pour un incident critique, bloquez la salle : elle reste indisponible jusqu’à ce que vous la rouvriez."
      actions={<Button variant="outline" size="sm" className="min-h-10" disabled={busy}
        onClick={() => { setDecision(null); setRevision(n => n + 1); }}>
        <RefreshCw className="size-4" aria-hidden="true" />Actualiser
      </Button>} />

    {rows?.some(r => r.priorite === "CRITIQUE" && !r.salleBloquee && (r.statut === "SIGNALE" || r.statut === "EN_COURS")) &&
      <div role="status" className="flex items-center gap-2 rounded-xl border border-red-200 border-l-4 border-l-red-600 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
        <TriangleAlert className="size-5 shrink-0" aria-hidden="true" />
        Un incident critique est ouvert : pensez à bloquer la salle concernée.
      </div>}

    <FilterBar activeCount={filter ? 1 : 0} onClear={() => { setFilter(""); setDecision(null); }}
      onApply={() => setDecision(null)} title="Filtrer par statut">
      <div className="grid gap-3 lg:flex lg:items-end">
        <Field label="Statut" className="lg:w-80">
          <SelectField value={filter} onChange={e => { setFilter(e); setDecision(null); }}
            placeholder="Ouverts (signalés et en cours)" options={Object.entries(incidentStatus)} />
        </Field>
      </div>
    </FilterBar>

    {error && rows === null && <ErrorState message={error} onRetry={retry} />}
    {error && rows !== null && <ErrorState message={error} onRetry={retry} compact />}

    {rows === null && !error && <ListSkeleton rows={5} />}
    {rows?.length === 0 && <div className="rounded-xl border bg-card">
      <EmptyState icon={Wrench} title="Aucun incident."
        description={filter ? "Aucun incident ne correspond à ce statut." : undefined} />
    </div>}

    {!!rows?.length && <ResponsiveList
      rows={rows}
      rowKey={(row) => row.id}
      barClass={(row) => statusTone(row.statut).bar}
      columns={[
        { key: "ref", label: "Incident" },
        { key: "salle", label: "Salle" },
        { key: "probleme", label: "Problème" },
        { key: "priorite", label: "Priorité" },
        { key: "statut", label: "Statut" },
        { key: "decision", label: "Décision", className: "text-right" },
      ]}
      renderCells={(row) => [
        <div key="r"><span className="font-mono font-semibold whitespace-nowrap text-brand-700 dark:text-brand-400">{row.reference}</span>
          <span className="block text-xs text-muted-foreground">{campusDateTime(row.dateDeclaration)}</span></div>,
        <div key="s"><strong className="font-semibold">{row.salle}</strong>{row.batiment && <span className="text-muted-foreground"> · {row.batiment}</span>}</div>,
        <div key="p" className="max-w-xs">
          <span className="font-medium">{incidentTypes[row.type]}{row.equipement && " · " + (equipment[row.equipement] || row.equipement)}</span>
          <span className="block text-xs text-muted-foreground">{row.description}</span>
          <span className="block text-xs text-muted-foreground">Signalé par {row.declarant}</span>
        </div>,
        <StatusBadge key="pr" value={row.priorite} label={incidentPriorities[row.priorite]} />,
        <div key="st" className="grid gap-1.5">
          <StatusBadge value={row.statut} label={incidentStatus[row.statut]} />
          {row.salleBloquee && <StatusBadge value="REFUSEE" label="Salle bloquée" />}
          {row.technicien && <span className="text-xs text-muted-foreground">{row.technicien}</span>}
          {row.motif && <span className="text-xs text-muted-foreground">{row.motif}</span>}
        </div>,
        actions(row),
      ]}
      renderCard={(row) => <div className="grid gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <span className="font-mono text-sm font-semibold text-brand-700 dark:text-brand-400">{row.reference}</span>
            <span className="block text-xs text-muted-foreground">{campusDateTime(row.dateDeclaration)}</span>
          </div>
          <StatusBadge value={row.statut} label={incidentStatus[row.statut]} />
        </div>
        <div>
          <strong className="text-sm font-semibold">{row.salle}</strong>
          {row.batiment && <span className="text-sm text-muted-foreground"> · {row.batiment}</span>}
        </div>
        <p className="m-0 text-sm">{incidentTypes[row.type]}{row.equipement && " · " + (equipment[row.equipement] || row.equipement)}</p>
        <p className="m-0 text-sm text-muted-foreground">{row.description}</p>
        <p className="m-0 text-xs text-muted-foreground">Signalé par {row.declarant}</p>
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge value={row.priorite} label={incidentPriorities[row.priorite]} />
          {row.salleBloquee && <StatusBadge value="REFUSEE" label="Salle bloquée" />}
        </div>
        {row.technicien && <p className="m-0 text-xs text-muted-foreground">{row.technicien}</p>}
        {row.motif && <p className="m-0 text-xs text-muted-foreground">{row.motif}</p>}
        {actions(row)}
      </div>}
    />}

    <Dialog open={decision?.action === "assign" || decision?.action === "reject"}
      onOpenChange={(open) => { if (!open && !busy) setDecision(null); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        {decision && decision.action !== "block" && <>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">
              {{ assign: "Assigner", reject: "Rejeter" }[decision.action]} · {decision.row.reference} · {decision.row.salle}
            </DialogTitle>
            <DialogDescription>
              {decision.action === "assign"
                ? "Choisissez le technicien et confirmez la priorité de l’intervention."
                : "Indiquez au déclarant pourquoi ce signalement est rejeté."}
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={confirm}>
            {decision.action === "assign" ? <>
              <Field label="Technicien">
                <SelectField required value={decision.technicienId}
                  onChange={value => setDecision({ ...decision, technicienId: value })}
                  placeholder="Choisir un technicien"
                  options={technicians.map(t => [t.id, t.email])} />
              </Field>
              <Field label="Priorité">
                <SelectField required value={decision.priorite}
                  onChange={value => setDecision({ ...decision, priorite: value })}
                  options={Object.entries(incidentPriorities)} />
              </Field>
              {technicians.length === 0 &&
                <p className="m-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                  Aucun technicien actif : créez-en un dans « Comptes utilisateurs ».</p>}
            </> : <Field label="Motif communiqué au déclarant">
              <Input required maxLength={500} value={decision.note} className="h-10"
                onChange={e => setDecision({ ...decision, note: e.target.value })} />
            </Field>}
            {dialogError && <ErrorState compact message={dialogError} />}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" className="min-h-10" disabled={busy}>
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Confirmer
              </Button>
              <Button type="button" variant="outline" className="min-h-10" disabled={busy}
                onClick={() => setDecision(null)}>Annuler</Button>
            </div>
          </form>
        </>}
      </DialogContent>
    </Dialog>

    <ConfirmDialog
      open={decision?.action === "block"}
      onOpenChange={(open) => { if (!open && !busy) setDecision(null); }}
      title={decision ? "Bloquer la salle · " + decision.row.reference + " · " + decision.row.salle : ""}
      description="La salle sera indisponible dès maintenant et jusqu’à sa réouverture."
      confirmLabel="Confirmer"
      variant="destructive"
      busy={busy || decision?.affected === null}
      onConfirm={() => confirm()}
    >
      {decision?.action === "block" && <div className="grid gap-2 text-sm">
        {decision.affected === null ? <p role="status" className="m-0 text-muted-foreground">Recherche des réservations concernées…</p>
          : decision.affected.length === 0 ? <p className="m-0">Aucune réservation à venir n’est concernée.</p>
          : <>
            <p className="m-0">Ces réservations seront annulées ; chaque titulaire reçoit un e-mail avec le motif et des salles libres équivalentes :</p>
            <ul className="m-0 max-h-48 list-none space-y-1 overflow-y-auto rounded-lg border bg-muted/40 p-2 text-sm">
              {decision.affected.map(r => <li key={r.id}>{periodLabel(r.debut, r.fin)} · {r.titulaire}</li>)}
            </ul>
          </>}
      </div>}
      {dialogError && <ErrorState compact message={dialogError} />}
    </ConfirmDialog>

    <Dialog open={history != null} onOpenChange={(open) => { if (!open) setHistory(null); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        {history && <>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Historique · {history.reference}</DialogTitle>
            <DialogDescription>Étapes de traitement de cet incident.</DialogDescription>
          </DialogHeader>
          <ul className="m-0 grid list-none gap-2 p-0">
            {history.entries.map((h, n) => <li key={n} className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
              <span className="text-muted-foreground">{campusDateTime(h.dateAction)}</span>
              <span className="font-medium"> · {incidentStatus[h.statut]} · {h.auteur}</span>
              {h.note && <span className="block text-muted-foreground">{h.note}</span>}
            </li>)}
          </ul>
        </>}
      </DialogContent>
    </Dialog>
  </div>;
}
