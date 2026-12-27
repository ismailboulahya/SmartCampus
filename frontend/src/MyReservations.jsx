import { useEffect, useState } from "react";
import { api } from "./api";
import RoomBooking from "./RoomBooking";
import { campusToday, periodLabel } from "./RoomTimetable";
import { isActive, reservationStatus } from "./reservationStatus";
import { toast } from "sonner";
import { CalendarCheck, CalendarX2, History, Loader2 } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import ResponsiveList from "@/components/ResponsiveList";
import StatusBadge from "@/components/StatusBadge";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import ListSkeleton from "@/components/ListSkeleton";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { statusTone } from "@/lib/status";

function ReservationMeta({ r }) {
  return <div className="grid gap-2">
    <div><strong className="text-sm font-semibold">{r.salle}</strong>
      {r.batiment && <span className="text-sm text-muted-foreground"> · {r.batiment}</span>}</div>
    <p className="m-0 text-sm text-muted-foreground">{periodLabel(r.debut, r.fin)}</p>
    <div className="flex flex-wrap items-center gap-1.5">
      <StatusBadge value={r.statut} label={reservationStatus[r.statut]} />
      {r.serieId && <span className="rounded-md border bg-muted/60 px-2 py-0.5 text-xs font-medium text-muted-foreground">Série hebdomadaire</span>}
      {r.presenceConfirmee && <span className="text-xs text-muted-foreground">Présence confirmée</span>}
    </div>
    {r.motif && <p className="m-0 text-sm text-muted-foreground">{r.motif}</p>}
  </div>;
}

export default function MyReservations({ token, endSession, close }) {
  const [items, setItems] = useState(null);
  const [rooms, setRooms] = useState(null);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null); // { kind: "single" | "series", row }
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const options = { token, signal: controller.signal };
    setError("");
    Promise.all([api("/reservations", options), api("/salles", options)])
      .then(([bookings, catalog]) => {
        if (!controller.signal.aborted) { setItems(bookings); setRooms(catalog); }
      })
      .catch(err => {
        if (controller.signal.aborted) return;
        if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
        else setError(err.message);
      });
    return () => controller.abort();
  }, [token, revision, endSession]);

  function refresh() {
    setError("");
    setItems(null);
    setEditing(null);
    setConfirm(null);
    setRevision(n => n + 1);
  }

  async function act(request, message) {
    setBusy(true);
    try {
      await request();
      refresh();
      if (message) toast.success(message);
    } catch (err) {
      if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
      else { setError(err.message); toast.error(err.message); }
    } finally { setBusy(false); }
  }

  function confirmAction() {
    const { kind, row } = confirm;
    if (kind === "series") {
      act(() => api("/reservations/series/" + row.serieId, { method: "DELETE", token }),
        "Série annulée : toutes ses dates à venir sont libérées.");
    } else {
      act(() => api("/reservations/" + row.id, { method: "DELETE", token }), "Réservation annulée.");
    }
  }

  if (editing) {
    return <RoomBooking key={editing.id} room={{ id: editing.salleId, nom: editing.salle }}
      rooms={rooms} reservationId={editing.id} period={editing} token={token} endSession={endSession}
      cancel={() => refresh()} done={booking => {
        const message = booking.statut === "EN_ATTENTE"
          ? "Modification enregistrée : elle attend la validation d’un administrateur."
          : "Réservation modifiée.";
        refresh();
        toast.success(message);
      }} />;
  }

  const active = items?.filter(r => isActive(r.statut)) ?? [];
  const closed = items?.filter(r => !isActive(r.statut)) ?? [];
  const today = campusToday();

  const actions = (r) => <div className="flex flex-wrap gap-2 lg:justify-end">
    {r.statut === "CONFIRMEE" && !r.presenceConfirmee && r.debut.slice(0, 10) === today &&
      <Button size="sm" className="min-h-10" disabled={busy}
        onClick={() => act(() => api("/reservations/" + r.id + "/presence", { method: "POST", token }),
          "Présence confirmée. Bonne séance !")}>
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Je suis présent(e)
      </Button>}
    <Button size="sm" variant="outline" className="min-h-10" disabled={busy} onClick={() => setEditing(r)}>Modifier</Button>
    <Button size="sm" variant="outline" className="min-h-10" disabled={busy}
      onClick={() => setConfirm({ kind: "single", row: r })}>
      {r.serieId ? "Annuler cette date" : "Annuler"}
    </Button>
    {r.serieId && <Button size="sm" variant="outline" className="min-h-10" disabled={busy}
      onClick={() => setConfirm({ kind: "series", row: r })}>Annuler toute la série</Button>}
  </div>;

  return <div className="grid gap-5">
    <PageHeader title="Mes réservations"
      actions={<Button variant="outline" className="min-h-10" disabled={busy} onClick={close}>Retour aux salles</Button>} />
    {error && items === null && <ErrorState message={error} onRetry={refresh} />}
    {error && items !== null && <ErrorState message={error} onRetry={refresh} compact />}
    {items === null && !error && <ListSkeleton rows={4} />}
    {items !== null && <>
      {active.length === 0
        ? <EmptyState icon={CalendarCheck} title="Aucune réservation à venir."
          description="Réservez une salle depuis le catalogue." />
        : <div className="grid gap-3">
          <p className="m-0 text-sm text-muted-foreground">Le jour J, confirmez votre présence entre 15 min avant et 15 min après le début :
            sans confirmation, la salle est libérée pour les autres.</p>
          <ResponsiveList
            rows={active}
            rowKey={r => r.id}
            barClass={r => statusTone(r.statut).bar}
            columns={[
              { key: "salle", label: "Salle" },
              { key: "creneau", label: "Créneau" },
              { key: "statut", label: "Statut" },
              { key: "actions", label: "Actions", className: "text-right" },
            ]}
            renderCells={r => [
              <div key="s"><strong className="font-semibold">{r.salle}</strong>{r.batiment && <span className="text-muted-foreground"> · {r.batiment}</span>}</div>,
              <span key="c" className="text-muted-foreground">{periodLabel(r.debut, r.fin)}</span>,
              <div key="st" className="grid gap-1.5">
                <StatusBadge value={r.statut} label={reservationStatus[r.statut]} />
                <div className="flex flex-wrap gap-1.5">
                  {r.serieId && <span className="rounded-md border bg-muted/60 px-2 py-0.5 text-xs font-medium text-muted-foreground">Série hebdomadaire</span>}
                  {r.presenceConfirmee && <span className="text-xs text-muted-foreground">Présence confirmée</span>}
                </div>
                {r.motif && <span className="text-xs text-muted-foreground">{r.motif}</span>}
              </div>,
              actions(r),
            ]}
            renderCard={r => <div className="grid gap-3 p-4">
              <ReservationMeta r={r} />
              {actions(r)}
            </div>}
          />
        </div>}
      {closed.length > 0 && <div className="mt-2 grid gap-3">
        <h2 className="m-0 flex items-center gap-2 text-lg font-semibold">
          <History className="size-5 text-muted-foreground" aria-hidden="true" />Suivi des demandes
        </h2>
        <ResponsiveList
          rows={closed}
          rowKey={r => r.id}
          barClass={r => statusTone(r.statut).bar}
          columns={[
            { key: "salle", label: "Salle" },
            { key: "creneau", label: "Créneau" },
            { key: "statut", label: "Statut" },
            { key: "motif", label: "Motif" },
          ]}
          renderCells={r => [
            <div key="s"><strong className="font-semibold">{r.salle}</strong>{r.batiment && <span className="text-muted-foreground"> · {r.batiment}</span>}</div>,
            <span key="c" className="text-muted-foreground">{periodLabel(r.debut, r.fin)}</span>,
            <StatusBadge key="st" value={r.statut} label={reservationStatus[r.statut]} />,
            <span key="m" className="text-muted-foreground">{r.motif || "—"}</span>,
          ]}
          renderCard={r => <div className="p-4"><ReservationMeta r={r} /></div>}
        />
      </div>}
    </>}

    <ConfirmDialog
      open={confirm != null}
      onOpenChange={(open) => { if (!open && !busy) setConfirm(null); }}
      title={confirm?.kind === "series" ? "Annuler toute la série ?" : "Annuler cette réservation ?"}
      description={confirm?.kind === "series"
        ? "Annuler toutes les dates à venir de cette série ?"
        : "Annuler cette réservation et libérer la salle ?"}
      confirmLabel={confirm?.kind === "series" ? "Confirmer l’annulation de la série" : "Confirmer l’annulation"}
      cancelLabel="Conserver"
      variant="destructive"
      busy={busy}
      onConfirm={confirmAction}
    >
      {confirm?.row && <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
        <span className="flex items-center gap-2 font-medium"><CalendarX2 className="size-4 text-muted-foreground" aria-hidden="true" />{confirm.row.salle}</span>
        <span className="mt-1 block text-muted-foreground">{periodLabel(confirm.row.debut, confirm.row.fin)}</span>
      </div>}
      {error && <ErrorState compact message={error} />}
    </ConfirmDialog>
  </div>;
}
