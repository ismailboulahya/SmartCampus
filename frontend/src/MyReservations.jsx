import { useEffect, useState } from "react";
import { api } from "./api";
import RoomBooking from "./RoomBooking";
import { campusNow, campusToday, periodLabel } from "./RoomTimetable";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { statusTone } from "@/lib/status";

const weekdays = ["Dim.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."];
const months = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

// « Lun. 28 déc. » à partir de "2026-12-28T09:00".
function dayLabel(debut) {
  const [year, month, day] = debut.slice(0, 10).split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return weekdays[weekday] + " " + day + " " + months[month - 1];
}

// « 09:00 – 11:00 » en heure du campus (déjà en heure locale dans l'API).
function timeLabel(debut, fin) {
  return debut.slice(11, 16) + " – " + fin.slice(11, 16);
}

const tabs = [
  { value: "upcoming", label: "À venir" },
  { value: "past", label: "Passées" },
  { value: "cancelled", label: "Annulées" },
];

function ReservationDetails({ r }) {
  const extras = r.serieId || r.presenceConfirmee || r.motif;
  if (!extras) return null;
  return <div className="grid gap-1">
    <div className="flex flex-wrap gap-1.5">
      {r.serieId && <span className="rounded-md border bg-muted/60 px-2 py-0.5 text-xs font-medium text-muted-foreground">Série hebdomadaire</span>}
      {r.presenceConfirmee && <span className="text-xs text-muted-foreground">Présence confirmée</span>}
    </div>
    {r.motif && <span className="text-xs text-muted-foreground">{r.motif}</span>}
  </div>;
}

export default function MyReservations({ token, endSession, onReserve }) {
  const [items, setItems] = useState(null);
  const [rooms, setRooms] = useState(null);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null); // { kind: "single" | "series", row }
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("upcoming");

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

  const now = campusNow();
  const isUpcoming = r => isActive(r.statut) && r.fin >= now;
  const upcoming = (items ?? []).filter(isUpcoming).sort((a, b) => a.debut.localeCompare(b.debut));
  const cancelled = (items ?? []).filter(r => r.statut === "ANNULEE").sort((a, b) => b.debut.localeCompare(a.debut));
  const past = (items ?? []).filter(r => r.statut !== "ANNULEE" && !isUpcoming(r)).sort((a, b) => b.debut.localeCompare(a.debut));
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

  function rows(list, withActions) {
    const columns = [
      { key: "date", label: "Date" },
      { key: "horaire", label: "Horaire" },
      { key: "salle", label: "Salle" },
      { key: "batiment", label: "Bâtiment" },
      { key: "statut", label: "Statut" },
      ...(withActions ? [{ key: "actions", label: "Actions", className: "text-right" }] : []),
    ];
    return <ResponsiveList
      rows={list}
      rowKey={r => r.id}
      barClass={r => statusTone(r.statut).bar}
      columns={columns}
      renderCells={r => [
        <span key="d" className="font-medium whitespace-nowrap">{dayLabel(r.debut)}</span>,
        <span key="h" className="font-mono text-muted-foreground tabular-nums whitespace-nowrap">{timeLabel(r.debut, r.fin)}</span>,
        <strong key="s" className="font-semibold">{r.salle}</strong>,
        <span key="b" className="text-muted-foreground">{r.batiment ? "Bâtiment " + r.batiment : "—"}</span>,
        <div key="st" className="grid gap-1.5">
          <StatusBadge value={r.statut} label={reservationStatus[r.statut]} />
          <ReservationDetails r={r} />
        </div>,
        ...(withActions ? [actions(r)] : []),
      ]}
      renderCard={r => <div className="grid gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="grid gap-1">
            <span className="text-sm font-semibold">{dayLabel(r.debut)}</span>
            <span className="font-mono text-sm text-muted-foreground tabular-nums">{timeLabel(r.debut, r.fin)}</span>
          </div>
          <StatusBadge value={r.statut} label={reservationStatus[r.statut]} />
        </div>
        <div className="grid gap-1">
          <strong className="text-sm font-semibold">{r.salle}</strong>
          <span className="text-sm text-muted-foreground">{r.batiment ? "Bâtiment " + r.batiment : "Bâtiment non renseigné"}</span>
        </div>
        <ReservationDetails r={r} />
        {withActions && actions(r)}
      </div>}
    />;
  }

  function panel(list, withActions, empty) {
    if (items === null) return error ? null : <ListSkeleton rows={4} />;
    if (list.length === 0) return <EmptyState {...empty} />;
    return <div className="grid gap-3">
      {withActions && <p className="m-0 text-sm text-muted-foreground">Le jour J, confirmez votre présence entre 15 min avant et 15 min après le début :
        sans confirmation, la salle est libérée pour les autres.</p>}
      {rows(list, withActions)}
    </div>;
  }

  return <div className="grid gap-5">
    <PageHeader title="Mes réservations"
      actions={<Button className="min-h-10" disabled={busy} onClick={onReserve}>+ Réserver une salle</Button>} />
    {error && items === null && <ErrorState message={error} onRetry={refresh} />}
    {error && items !== null && <ErrorState message={error} onRetry={refresh} compact />}
    {items === null && !error && <ListSkeleton rows={4} />}
    {items !== null && <Tabs value={tab} onValueChange={setTab} className="min-w-0 flex-col gap-3">
      <TabsList variant="line" aria-label="Filtrer mes réservations"
        className="h-auto w-full justify-start gap-2 overflow-x-auto border-b border-border p-0">
        {tabs.map(t => <TabsTrigger key={t.value} value={t.value}
          className="min-h-11 flex-none rounded-none px-4 text-sm text-muted-foreground after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary data-[state=active]:font-semibold data-[state=active]:text-primary data-[state=active]:after:opacity-100 sm:min-h-10">
          {t.label}
        </TabsTrigger>)}
      </TabsList>
      <TabsContent value="upcoming" className="mt-2">
        {panel(upcoming, true, {
          icon: CalendarCheck, title: "Aucune réservation à venir.",
          description: "Réservez une salle depuis le catalogue pour voir vos réservations ici.",
        })}
      </TabsContent>
      <TabsContent value="past" className="mt-2">
        {panel(past, false, {
          icon: History, title: "Aucune réservation passée.",
          description: "Vos réservations terminées apparaissent ici.",
        })}
      </TabsContent>
      <TabsContent value="cancelled" className="mt-2">
        {panel(cancelled, false, {
          icon: CalendarX2, title: "Aucune réservation annulée.",
          description: "Les réservations que vous annulez apparaissent ici.",
        })}
      </TabsContent>
    </Tabs>}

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
