import { useState } from "react";
import { api } from "./api";
import { periodError } from "./RoomPeriod";
import { incidentWarning } from "./incidentLabels";
import RoomTimetable, { campusToday, periodLabel } from "./RoomTimetable";
import { toast } from "sonner";
import { CalendarPlus, Loader2, TriangleAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import StatusBadge from "@/components/StatusBadge";
import ErrorState from "@/components/ErrorState";
import { Field, SelectField } from "@/components/FormField";
import DateField from "@/components/DateField";

const clockTime = "([01]?[0-9]|2[0-3]):[0-5][0-9]";
const validTime = new RegExp("^" + clockTime + "$");

function campusDateTime(date, time) {
  return date && validTime.test(time) ? date + "T" + time.padStart(5, "0") : "";
}

// SC-34 : ce que deviendra chaque date d'une série.
const occurrenceLabels = {
  LIBRE: "Libre · sera confirmée",
  PRIORITAIRE: "Priorité enseignant",
  VALIDATION: "Sur validation",
  INDISPONIBLE: "Indisponible · ignorée",
};
const occurrenceClass = { LIBRE: "CONFIRMEE", PRIORITAIRE: "EN_ATTENTE", VALIDATION: "EN_ATTENTE", INDISPONIBLE: "REFUSEE" };

export default function RoomBooking({ room, rooms, reservationId, period, token, endSession, done, cancel, teacher }) {
  const [roomId, setRoomId] = useState(room.id);
  const [date, setDate] = useState(() => period.debut.slice(0, 10) || campusToday());
  const [scheduleRevision, setScheduleRevision] = useState(0);
  const [start, setStart] = useState(period.debut.slice(11, 16));
  const [end, setEnd] = useState(period.fin.slice(11, 16));
  const debut = campusDateTime(date, start);
  const fin = campusDateTime(date, end);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Réservation récurrente : réservée aux enseignants, à la création seulement.
  const canRepeat = teacher && !reservationId;
  const [repeat, setRepeat] = useState(false);
  const [until, setUntil] = useState("");
  const [every, setEvery] = useState("1");
  const [preview, setPreview] = useState(null);
  const bookable = preview?.filter(o => o.etat !== "INDISPONIBLE").length ?? 0;

  function seriesBody() {
    return {
      salleId: roomId, dateDebut: date, dateFin: until,
      heureDebut: start.padStart(5, "0"), heureFin: end.padStart(5, "0"), intervalleSemaines: Number(every),
    };
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (canRepeat && repeat && !preview) {
        setPreview(await api("/reservations/series/apercu", { method: "POST", token, body: seriesBody() }));
      } else if (canRepeat && repeat) {
        const result = await api("/reservations/series", { method: "POST", token, body: seriesBody() });
        done(result.reservees[0], result);
      } else {
        const path = reservationId ? "/reservations/" + reservationId : "/reservations";
        const booking = await api(path, {
          method: reservationId ? "PUT" : "POST", token, body: { salleId: roomId, debut, fin },
        });
        done(booking);
      }
    } catch (err) {
      if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
      else {
        setError(err.message);
        toast.error(err.message);
        if (err.status === 409) {
          setScheduleRevision(n => n + 1);
          setPreview(null);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  const label = busy ? "Enregistrement…"
    : reservationId ? "Enregistrer la modification"
    : repeat && canRepeat ? (preview ? "Réserver " + bookable + " date(s)" : "Voir les dates")
    : "Confirmer la réservation";

  return <Card className="mx-auto w-full max-w-3xl gap-0 rounded-xl shadow-sm">
    <CardHeader className="border-b px-5 py-4">
      <CardTitle className="flex items-center gap-2 text-lg font-semibold">
        <CalendarPlus className="size-5 text-brand-600" aria-hidden="true" />
        {reservationId ? "Modifier ma réservation" : "Réserver " + room.nom}
      </CardTitle>
    </CardHeader>
    <CardContent className="gap-4 px-5 py-5">
      {/* Toute modification invalide l'aperçu : il faut le recalculer avant de réserver. */}
      <form onSubmit={submit} onChange={() => { setError(""); setPreview(null); }} className="grid gap-5">
        <fieldset className="grid min-w-0 gap-4" disabled={busy}>
          <legend className="mb-1 text-sm font-semibold">Créneau · heure du campus</legend>
          {rooms && <Field label="Salle">
            <SelectField value={roomId} onChange={(next) => setRoomId(Number(next))}
              options={rooms.map(r => [r.id, r.nom + (r.batiment ? " · " + r.batiment : "")])} />
          </Field>}
          <p className="m-0 text-sm text-muted-foreground">Salles réservables de 8 h à 12 h et de 14 h à 18 h. Saisissez les heures au format 24 h.</p>
          <Field label={repeat && canRepeat ? "Première séance" : "Date de réservation"}>
            <DateField name="date" value={date} ariaLabel={repeat && canRepeat ? "Première séance" : "Date de réservation"}
              onChange={setDate} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Heure de début">
              <Input type="text" name="debut" value={start} pattern={clockTime} className="h-10"
                required placeholder="10:00" title="Heure sur 24 h, par exemple 10:00"
                onChange={e => setStart(e.target.value.trim())} />
            </Field>
            <Field label="Heure de fin">
              <Input type="text" name="fin" value={end} pattern={clockTime} className="h-10"
                required placeholder="12:00" title="Heure sur 24 h, par exemple 12:00"
                onChange={e => setEnd(e.target.value.trim())}
                ref={input => input?.setCustomValidity(periodError({ debut, fin }, true))} />
            </Field>
          </div>
          {canRepeat && <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="size-4 accent-brand-600" checked={repeat}
              onChange={e => setRepeat(e.target.checked)} /> Répéter ce créneau chaque semaine
          </label>}
          {canRepeat && repeat && <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Dernière séance au plus tard le">
              <DateField name="until" value={until} min={date || undefined}
                ariaLabel="Dernière séance au plus tard le" onChange={setUntil} />
            </Field>
            <Field label="Fréquence">
              <SelectField value={every} onChange={setEvery} options={[
                ["1", "Chaque semaine"], ["2", "Toutes les 2 semaines"],
                ["3", "Toutes les 3 semaines"], ["4", "Toutes les 4 semaines"],
              ]} />
            </Field>
          </div>}
        </fieldset>

        {canRepeat && repeat && preview && <div className="grid gap-3 rounded-xl border bg-muted/30 p-4" aria-live="polite">
          <h3 className="m-0 text-base font-semibold">Aperçu de la série</h3>
          <p className="m-0 text-sm text-muted-foreground">Chaque date est contrôlée comme une réservation simple. Seules les dates disponibles seront réservées.</p>
          <ul className="m-0 grid list-none gap-2 p-0">
            {preview.map(o => <li key={o.debut} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-sm">
              <span className="font-medium">{periodLabel(o.debut, o.fin)}</span>
              <StatusBadge value={occurrenceClass[o.etat]} label={occurrenceLabels[o.etat]} />
              {o.motif && <small className="w-full text-xs text-muted-foreground">{o.motif}</small>}
            </li>)}
          </ul>
          {bookable === 0 && <ErrorState compact message="Aucune date n’est disponible : modifiez le créneau ou la période." />}
        </div>}

        {date && <RoomTimetable roomId={roomId} date={date} token={token}
          revision={scheduleRevision} endSession={endSession} />}

        {!!room.incidents?.length && <div role="status" className="flex gap-2 rounded-xl border border-red-200 border-l-4 border-l-red-600 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>Attention : {room.incidents.map(incidentWarning).join(" ; ")}. Vérifiez que cela ne gêne pas votre activité.</span>
        </div>}
        {room.validationRequise &&
          <p className="m-0 text-sm text-muted-foreground">Cette salle est soumise à validation : votre demande sera examinée par un administrateur.</p>}
        {room.prioriteEnseignantRequise && debut === period.debut && fin === period.fin &&
          <p className="m-0 text-sm text-muted-foreground">Cette réservation remplacera les réservations étudiantes sur ce créneau. Les étudiants concernés seront prévenus par e-mail.</p>}
        {error && <ErrorState compact message={error} />}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="min-h-10" disabled={busy || (repeat && canRepeat && preview !== null && bookable === 0)}>
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {label}
          </Button>
          <Button type="button" variant="outline" className="min-h-10" disabled={busy} onClick={cancel}>
            {reservationId ? "Retour à mes réservations" : "Retour au catalogue"}
          </Button>
        </div>
      </form>
    </CardContent>
  </Card>;
}
