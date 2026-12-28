import { useEffect, useState } from "react";
import { api } from "./api";

import { equipment } from "./roomEquipment";
import { incidentWarning } from "./incidentLabels";
import { endTimes, startTimes } from "./roomSlots";
import RoomEditor from "./RoomEditor";
import RoomBlocks from "./RoomBlocks";
import RoomBooking from "./RoomBooking";
import RoomTimetable, { campusToday, periodLabel } from "./RoomTimetable";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Pencil,
  Plus,
  Search,
  SearchX,
  Trash2,
  TriangleAlert,
  Users,
} from "lucide-react";
import PageHeader from "@/components/PageHeader";
import FilterChips from "@/components/FilterChips";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import ListSkeleton from "@/components/ListSkeleton";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Field, SelectField } from "@/components/FormField";
import DateField from "@/components/DateField";
import BuildingSelect from "./BuildingSelect";
import { cn } from "@/lib/utils";

const emptyFilters = {
  date: "",
  debut: "08:00",
  fin: "09:00",
  batiment: "",
  capaciteMin: "",
  equipement: "",
  accessiblePmr: false,
};

function equipmentList(room) {
  return room.equipements.map((item) => equipment[item] || item).join(", ") || "Aucun équipement renseigné";
}

// Convertit les filtres du formulaire en paramètres attendus par GET /api/salles.
function toQuery(filters) {
  const query = new URLSearchParams();
  if (filters.date) {
    query.set("debut", filters.date + "T" + filters.debut);
    query.set("fin", filters.date + "T" + filters.fin);
  }
  if (filters.batiment) query.set("batiment", filters.batiment);
  if (filters.capaciteMin) query.set("capaciteMin", filters.capaciteMin);
  if (filters.equipement) query.set("equipement", filters.equipement);
  if (filters.accessiblePmr) query.set("accessiblePmr", "true");
  return query;
}

function slotText(value) {
  return value ? value.replace("T", " ").slice(0, 16) : "…";
}

export default function RoomCatalog({ token, endSession, canManage, teacher, readOnly = false }) {
  // Les techniciens consultent les salles sans réserver (SC-50).
  const canBook = !canManage && !readOnly;
  const [filters, setFilters] = useState(emptyFilters);
  const [search, setSearch] = useState("");
  const [id, setId] = useState(null);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [mode, setMode] = useState(null);
  const [bookingRoom, setBookingRoom] = useState(null);
  const [scheduleDate, setScheduleDate] = useState(campusToday);
  const [scheduleRevision, setScheduleRevision] = useState(0);
  const path = id === null ? "/salles" + search : "/salles/" + id;
  const current = result?.path === path && result.revision === revision ? result : null;
  const applied = new URLSearchParams(search);

  useEffect(() => {
    const controller = new AbortController();
    api(path, { token, signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, revision, data });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (error.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
        else setResult({ path, revision, error: error.message });
      });
    return () => controller.abort();
  }, [path, revision, token, endSession]);

  function runSearch(nextFilters) {
    const query = toQuery(nextFilters);
    setSearch(query.size ? "?" + query.toString() : "");
    setRevision((value) => value + 1);
  }

  function searchRooms(event) {
    event.preventDefault();
    runSearch(filters);
  }

  function resetFilters(next = emptyFilters) {
    setFilters(next);
    runSearch(next);
  }

  function changeStart(value) {
    const ends = endTimes(value);
    setFilters((currentFilters) => ({
      ...currentFilters,
      debut: value,
      fin: ends.includes(currentFilters.fin) ? currentFilters.fin : ends[0] || "",
    }));
  }

  function openRoom(room) {
    setScheduleDate(applied.get("debut")?.slice(0, 10) || campusToday());
    setId(room.id);
  }

  if (bookingRoom) {
    return <RoomBooking room={bookingRoom} token={token} endSession={endSession} teacher={teacher}
      period={{ debut: applied.get("debut") || "", fin: applied.get("fin") || "" }}
      cancel={() => setBookingRoom(null)} done={(booking, series) => {
        const when = booking.salle + " le " + periodLabel(booking.debut, booking.fin);
        setScheduleDate(booking.debut.slice(0, 10));
        setId(booking.salleId);
        setBookingRoom(null);
        setRevision(value => value + 1);
        toast.success(series
          ? "Série enregistrée pour " + booking.salle + " : " + series.reservees.length + " date(s) réservée(s)"
            + (series.ignorees.length ? ", " + series.ignorees.length + " ignorée(s)" : "")
            + ". Le récapitulatif vous a été envoyé par e-mail."
          : booking.statut === "EN_ATTENTE"
          ? "Demande enregistrée pour " + when + ". Elle attend la validation d’un administrateur : " + booking.motif
          : "Réservation confirmée pour " + when + ".");
      }} />;
  }

  if (mode && canManage) {
    return <RoomEditor mode={mode} room={mode === "create" ? null : current?.data} token={token} endSession={endSession}
      cancel={() => setMode(null)} done={(room) => {
        setId(room?.id ?? null);
        setMode(null);
        setRevision((value) => value + 1);
        toast.success(mode === "delete" ? "Salle supprimée." : "Salle enregistrée.");
      }} />;
  }

  const chips = [];
  if (applied.get("debut") || applied.get("fin")) {
    chips.push({ key: "periode", label: "Créneau : " + slotText(applied.get("debut")) + " → " + slotText(applied.get("fin")),
      onRemove: () => resetFilters({ ...filters, date: "" }) });
  }
  if (applied.get("batiment")) chips.push({ key: "batiment", label: "Bâtiment : " + applied.get("batiment"),
    onRemove: () => resetFilters({ ...filters, batiment: "" }) });
  if (applied.get("accessiblePmr")) chips.push({ key: "pmr", label: "Accessible PMR",
    onRemove: () => resetFilters({ ...filters, accessiblePmr: false }) });
  if (applied.get("capaciteMin")) chips.push({ key: "capacite", label: "Capacité : " + applied.get("capaciteMin") + "+",
    onRemove: () => resetFilters({ ...filters, capaciteMin: "" }) });
  if (applied.get("equipement")) chips.push({ key: "equipement", label: "Équipement : " + (equipment[applied.get("equipement")] || applied.get("equipement")),
    onRemove: () => resetFilters({ ...filters, equipement: "" }) });

  const ends = endTimes(filters.debut);

  return (
    <div className="grid gap-5">
      <PageHeader
        title={id === null ? "Salles" : "Fiche de salle"}
        subtitle={id === null ? (canManage
          ? "Ouvrez une salle pour la modifier, consulter son planning ou la bloquer pour maintenance."
          : readOnly ? "Consultez les salles, leurs équipements et leur planning."
          : "Choisissez un créneau pour voir les salles libres. Ouvert de 8 h à 12 h et de 14 h à 18 h.") : null}
        actions={<>
          {canManage && id === null && <Button className="min-h-10" onClick={() => setMode("create")}>
            <Plus className="size-4" aria-hidden="true" />Ajouter une salle
          </Button>}
          {id !== null && <Button variant="outline" className="min-h-10" onClick={() => setId(null)}>
            <ArrowLeft className="size-4" aria-hidden="true" />Retour aux résultats
          </Button>}
        </>}
      />

      {id === null && (
        <form onSubmit={searchRooms} className="grid gap-3">
          <Card className="gap-0 rounded-xl p-5 shadow-sm">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
              <Field label="Date" className="min-w-0">
                <DateField value={filters.date} onChange={(value) => setFilters({ ...filters, date: value })} ariaLabel="Date" />
              </Field>
              <Field label="De" className="min-w-0">
                <SelectField value={filters.debut} onChange={changeStart} options={startTimes.map((time) => [time, time])} />
              </Field>
              <Field label="À" className="min-w-0">
                <SelectField value={filters.fin} onChange={(value) => setFilters({ ...filters, fin: value })}
                  options={ends.map((time) => [time, time])} />
              </Field>
              <Field label="Bâtiment" className="min-w-0">
                <BuildingSelect token={token} name={undefined} placeholder="Tous les bâtiments" value={filters.batiment}
                  onChange={(value) => setFilters({ ...filters, batiment: value })} />
              </Field>
              <Field label="Places minimum" className="min-w-0">
                <Input type="number" min="1" max="2147483647" step="1" placeholder="Ex. : 20" className="h-10"
                  value={filters.capaciteMin} onChange={(e) => setFilters({ ...filters, capaciteMin: e.target.value })} />
              </Field>
              <Field label="Équipement" className="min-w-0">
                <SelectField value={filters.equipement} onChange={(value) => setFilters({ ...filters, equipement: value })}
                  options={Object.entries(equipment)} placeholder="Tous" />
              </Field>
              <label className="flex min-h-10 items-center gap-2 text-sm font-medium lg:col-span-4">
                <input type="checkbox" checked={filters.accessiblePmr} className="size-4 accent-brand-600"
                  onChange={(e) => setFilters({ ...filters, accessiblePmr: e.target.checked })} />
                Accessible PMR
              </label>
              <div className="lg:col-span-2 lg:flex lg:justify-end">
                <Button type="submit" className="min-h-10 w-full sm:w-auto">
                  <Search className="size-4" aria-hidden="true" />Rechercher
                </Button>
              </div>
            </div>
          </Card>
          <FilterChips chips={chips} onClearAll={() => resetFilters()} />
        </form>
      )}

      <div aria-live="polite">
        {!current ? (
          id === null ? <ListSkeleton rows={4} /> : <div className="grid gap-3 rounded-xl border bg-card p-5">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : current.error ? (
          <ErrorState message={current.error} onRetry={() => setRevision((value) => value + 1)} />
        ) : id !== null ? (
          <div className="grid gap-4">
            <Card className="gap-4 rounded-xl p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h2 className="m-0 text-xl font-semibold">{current.data.nom}</h2>
                {canManage ? <div className="flex flex-wrap gap-2">
                  <Button variant="outline" className="min-h-10" onClick={() => setMode("edit")}>
                    <Pencil className="size-4" aria-hidden="true" />Modifier
                  </Button>
                  <Button variant="destructive" className="min-h-10" onClick={() => setMode("delete")}>
                    <Trash2 className="size-4" aria-hidden="true" />Supprimer
                  </Button>
                </div> : canBook && <div className="flex flex-wrap gap-2">
                  <Button className="min-h-10" onClick={() => setBookingRoom(current.data)}>Réserver cette salle</Button>
                </div>}
              </div>
              <dl className="m-0 grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Bâtiment</dt>
                  <dd className="m-0 mt-0.5 font-medium">{current.data.batiment || "À renseigner"}</dd></div>
                <div><dt className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Accessibilité PMR</dt>
                  <dd className="m-0 mt-0.5 font-medium">{current.data.accessiblePmr == null ? "À renseigner" : current.data.accessiblePmr ? "Accessible" : "Non accessible"}</dd></div>
                <div><dt className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Capacité</dt>
                  <dd className="m-0 mt-0.5 font-medium">{current.data.capacite} places</dd></div>
                <div><dt className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Équipements</dt>
                  <dd className="m-0 mt-0.5 font-medium">{equipmentList(current.data)}</dd></div>
                <div className="sm:col-span-2"><dt className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Réservation</dt>
                  <dd className="m-0 mt-0.5 font-medium">{current.data.validationRequise ? "Soumise à validation administrative" : "Confirmation immédiate"}</dd></div>
              </dl>
              {/* SC-52 : incidents ouverts sur la salle, visibles avant de réserver. */}
              {!!current.data.incidents?.length && <div role="status" className="rounded-xl border border-red-200 border-l-4 border-l-red-600 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                <strong className="flex items-center gap-1.5"><TriangleAlert className="size-4" aria-hidden="true" />
                  Incident{current.data.incidents.length > 1 ? "s" : ""} en cours sur cette salle</strong>
                <ul className="m-0 mt-2 list-disc space-y-1 pl-5">{current.data.incidents.map(a => <li key={a.reference}>
                  {incidentWarning(a)} ({a.reference})</li>)}</ul>
              </div>}
            </Card>
            <RoomTimetable roomId={id} date={scheduleDate} setDate={setScheduleDate} token={token}
              revision={scheduleRevision} endSession={endSession} />
            {canManage && <RoomBlocks key={id} roomId={id} token={token} endSession={endSession}
              onChange={() => setScheduleRevision(n => n + 1)} />}
          </div>
        ) : current.data.length === 0 ? (
          search
            ? <EmptyState icon={SearchX} title="Aucune salle ne correspond à ces critères."
              description="Modifiez le créneau ou les filtres, puis relancez la recherche."
              action={<Button variant="outline" onClick={() => resetFilters()}>Effacer les filtres</Button>} />
            : <EmptyState icon={Building2} title="Aucune salle n’est enregistrée pour le moment."
              description="Les salles ajoutées par l’administration apparaîtront ici." />
        ) : (
          <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 xl:grid-cols-3" aria-label="Salles correspondant à la recherche">
            {current.data.map((room) => (
              <li key={room.id} className="flex flex-col rounded-xl border bg-card p-4 shadow-sm transition-all duration-150 hover:shadow-md motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.995]">
                <button type="button"
                  className="flex flex-1 flex-col gap-1.5 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={"Voir la fiche de " + room.nom}
                  onClick={() => openRoom(room)}>
                  <span className="flex items-start justify-between gap-2">
                    <span className="text-base font-semibold">{room.nom}</span>
                    <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </span>
                  <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Building2 className="size-4 shrink-0" aria-hidden="true" />
                    {room.batiment ? "Bâtiment " + room.batiment : "Bâtiment à renseigner"} ·{" "}
                    <Users className="size-4 shrink-0" aria-hidden="true" />
                    {room.capacite} {room.capacite === 1 ? "place" : "places"}
                  </span>
                  <span className="flex flex-wrap gap-1.5 pt-1">
                    {room.equipements.length ? room.equipements.map((item) => (
                      <span className="rounded-md border bg-muted/60 px-2 py-0.5 text-xs font-medium text-muted-foreground" key={item}>{equipment[item] || item}</span>
                    )) : <span className="text-xs text-muted-foreground">Aucun équipement renseigné</span>}
                    {room.validationRequise && <span className="rounded-md border bg-muted/60 px-2 py-0.5 text-xs font-medium text-muted-foreground">Sur validation</span>}
                  </span>
                  {room.incidents?.map(a => <span key={a.reference}
                    className="inline-flex w-fit items-center gap-1.5 rounded-full border border-status-danger-bar/30 bg-status-danger-bg px-2.5 py-0.5 text-xs font-semibold text-status-danger-fg">
                    <TriangleAlert className="size-3" aria-hidden="true" />{incidentWarning(a)}</span>)}
                </button>
                {canBook ? <div className={cn("mt-3 flex flex-wrap gap-2 border-t pt-3")}>
                  <Button variant="outline" className="min-h-10 flex-1 border-primary text-primary hover:bg-brand-50 hover:text-primary dark:hover:bg-brand-950"
                    aria-label={"Réserver " + room.nom} onClick={() => setBookingRoom(room)}>
                    {room.prioriteEnseignantRequise ? "Réserver en priorité" : "Réserver"}
                  </Button>
                  <Button variant="ghost" className="min-h-10" aria-label={"Planning de " + room.nom} onClick={() => openRoom(room)}>
                    Planning
                  </Button>
                </div> : <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
                  <Button variant="outline" className="min-h-10 flex-1" onClick={() => openRoom(room)}>
                    {canManage ? "Gérer la salle" : "Voir le planning"}
                  </Button>
                </div>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
