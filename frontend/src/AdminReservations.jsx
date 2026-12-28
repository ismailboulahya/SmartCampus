import { useEffect, useState } from "react";
import { api } from "./api";
import { periodLabel } from "./RoomTimetable";
import { reservationStatus } from "./reservationStatus";
import { toast } from "sonner";
import { CalendarCheck, Loader2, RefreshCw } from "lucide-react";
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

const profiles = { STUDENT: "Étudiant", TEACHER: "Enseignant" };

/** Supervision des réservations : cas exceptionnels à traiter et annulation motivée. */
export default function AdminReservations({ token, endSession }) {
  const [filter, setFilter] = useState("EN_ATTENTE");
  const [rows, setRows] = useState(null);
  const [revision, setRevision] = useState(0);
  const [decision, setDecision] = useState(null);
  const [motif, setMotif] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dialogError, setDialogError] = useState("");

  useEffect(() => {
    const aborter = new AbortController();
    setRows(null);
    setError("");
    api("/admin/reservations" + (filter ? "?statut=" + filter : ""), { token, signal: aborter.signal })
      .then(data => { if (!aborter.signal.aborted) setRows(data); })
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

  function choose(row, action) {
    setDecision({ row, action });
    setMotif("");
    setDialogError("");
  }

  async function confirm(event) {
    if (event) event.preventDefault();
    if (busy) return;
    const { row, action } = decision;
    setBusy(true);
    setDialogError("");
    try {
      const updated = await api("/admin/reservations/" + row.id + "/" + action, {
        method: "POST", token, body: action === "approuver" ? undefined : { motif: motif.trim() },
      });
      toast.success(updated.salle + " · " + periodLabel(updated.debut, updated.fin) + " · " + reservationStatus[updated.statut]);
      setDecision(null);
      setRevision(n => n + 1);
    } catch (err) {
      if (err.status === 401 || err.status === 403) endSession("Votre accès a expiré. Reconnectez-vous.");
      else { setDialogError(err.message); toast.error(err.message); }
    } finally { setBusy(false); }
  }

  const labels = { approuver: "Approuver", refuser: "Refuser", annuler: "Annuler la réservation" };

  const actions = (row) => <div className="flex flex-wrap gap-2 lg:justify-end">
    {row.statut === "EN_ATTENTE" && <>
      <Button size="sm" className="min-h-9" disabled={busy} onClick={() => choose(row, "approuver")}>Approuver</Button>
      <Button size="sm" variant="outline" className="min-h-9" disabled={busy} onClick={() => choose(row, "refuser")}>Refuser</Button>
    </>}
    {row.statut === "CONFIRMEE" && <Button size="sm" variant="outline" className="min-h-9" disabled={busy}
      onClick={() => choose(row, "annuler")}>Annuler</Button>}
    {!["EN_ATTENTE", "CONFIRMEE"].includes(row.statut) && <span className="text-muted-foreground">—</span>}
  </div>;

  return <div className="grid gap-5">
    <PageHeader title="Réservations à venir"
      subtitle="Les réservations ordinaires sont confirmées automatiquement. Seuls les cas exceptionnels (salle sensible, quota étudiant dépassé) attendent votre décision."
      actions={<Button variant="outline" size="sm" className="min-h-10" disabled={busy}
        onClick={() => { setDecision(null); setRevision(n => n + 1); }}>
        <RefreshCw className="size-4" aria-hidden="true" />Actualiser
      </Button>} />

    <FilterBar activeCount={filter ? 1 : 0} onClear={() => { setFilter(""); setDecision(null); }}
      onApply={() => setDecision(null)} title="Filtrer par statut">
      <div className="grid gap-3 lg:flex lg:items-end">
        <Field label="Statut" className="lg:w-72">
          <SelectField value={filter} onChange={e => { setFilter(e); setDecision(null); }}
            placeholder="Tous les statuts" options={Object.entries(reservationStatus)} />
        </Field>
      </div>
    </FilterBar>

    {error && <ErrorState message={error} onRetry={retry} compact />}
    {rows === null && !error && <ListSkeleton rows={5} />}
    {rows?.length === 0 && <div className="rounded-xl border bg-card">
      <EmptyState icon={CalendarCheck}
        title={filter === "EN_ATTENTE" ? "Aucune demande à traiter." : "Aucune réservation."} />
    </div>}

    {!!rows?.length && <ResponsiveList
      rows={rows}
      rowKey={(row) => row.id}
      barClass={(row) => statusTone(row.statut).bar}
      columns={[
        { key: "creneau", label: "Créneau" },
        { key: "salle", label: "Salle" },
        { key: "demandeur", label: "Demandeur" },
        { key: "statut", label: "Statut" },
        { key: "decision", label: "Décision", className: "text-right" },
      ]}
      renderCells={(row) => [
        <span key="c" className="font-medium whitespace-nowrap">{periodLabel(row.debut, row.fin)}</span>,
        <div key="s"><strong className="font-semibold">{row.salle}</strong>{row.batiment && <span className="text-muted-foreground"> · {row.batiment}</span>}
          {row.serieId && <span className="block text-xs text-muted-foreground">Série hebdomadaire</span>}</div>,
        <div key="d"><span className="font-medium">{row.titulaire}</span>
          <span className="block text-xs text-muted-foreground">{profiles[row.profil] || row.profil}</span></div>,
        <div key="st" className="grid gap-1.5">
          <StatusBadge value={row.statut} label={reservationStatus[row.statut]} />
          {row.motif && <span className="text-xs text-muted-foreground">{row.motif}</span>}
        </div>,
        actions(row),
      ]}
      renderCard={(row) => <div className="grid gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <strong className="text-sm font-semibold">{row.salle}</strong>
            {row.batiment && <span className="text-sm text-muted-foreground"> · {row.batiment}</span>}
            {row.serieId && <span className="block text-xs text-muted-foreground">Série hebdomadaire</span>}
          </div>
          <StatusBadge value={row.statut} label={reservationStatus[row.statut]} />
        </div>
        <p className="m-0 text-sm text-muted-foreground">{periodLabel(row.debut, row.fin)}</p>
        <p className="m-0 text-sm">{row.titulaire} <span className="text-muted-foreground">· {profiles[row.profil] || row.profil}</span></p>
        {row.motif && <p className="m-0 text-sm text-muted-foreground">{row.motif}</p>}
        {actions(row)}
      </div>}
    />}

    <ConfirmDialog
      open={decision?.action === "approuver"}
      onOpenChange={(open) => { if (!open && !busy) setDecision(null); }}
      title="Approuver cette réservation ?"
      description={decision ? decision.row.salle + " · " + periodLabel(decision.row.debut, decision.row.fin) + " · " + decision.row.titulaire : ""}
      confirmLabel="Confirmer"
      busy={busy}
      onConfirm={() => confirm()}
    >
      {dialogError && <ErrorState compact message={dialogError} />}
    </ConfirmDialog>

    <Dialog open={decision?.action === "refuser" || decision?.action === "annuler"}
      onOpenChange={(open) => { if (!open && !busy) setDecision(null); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        {decision && decision.action !== "approuver" && <>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">{labels[decision.action]}</DialogTitle>
            <DialogDescription>
              {decision.row.salle} · {periodLabel(decision.row.debut, decision.row.fin)} · {decision.row.titulaire}
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={confirm}>
            <Field label="Motif communiqué au demandeur">
              <Input required maxLength={300} value={motif} className="h-10"
                onChange={e => setMotif(e.target.value)} />
            </Field>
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
  </div>;
}
