import { useEffect, useState } from "react";
import { api } from "./api";
import { CalendarClock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Field } from "@/components/FormField";
import { cn } from "@/lib/utils";

export function periodLabel(debut, fin) {
  const [date, start] = debut.split("T");
  return date.split("-").reverse().join("/") + " de " + start.slice(0, 5) + " à " + fin.split("T")[1].slice(0, 5);
}

const labels = {
  LIBRE: "Libre",
  RESERVE_ETUDIANT: "Réservé · étudiant",
  RESERVE_ENSEIGNANT: "Réservé · enseignant",
  BLOQUE: "Bloqué",
};

// Classes complètes par état (jamais de nom de classe construit par concaténation).
const slotTones = {
  LIBRE: { bar: "border-l-status-success-bar", dot: "bg-status-success-bar", text: "text-status-success-fg" },
  RESERVE_ETUDIANT: { bar: "border-l-status-info-bar", dot: "bg-status-info-bar", text: "text-status-info-fg" },
  RESERVE_ENSEIGNANT: { bar: "border-l-status-info-bar", dot: "bg-status-info-bar", text: "text-status-info-fg" },
  BLOQUE: { bar: "border-l-status-danger-bar", dot: "bg-status-danger-bar", text: "text-status-danger-fg" },
};

export function campusToday() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Casablanca", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const part = name => parts.find(item => item.type === name).value;
  return [part("year"), part("month"), part("day")].join("-");
}

/** Date et heure du campus au format "AAAA-MM-JJTHH:MM", comparable aux créneaux de l'API. */
export function campusNow() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Casablanca", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const part = name => parts.find(item => item.type === name).value;
  return [part("year"), part("month"), part("day")].join("-") + "T" + part("hour") + ":" + part("minute");
}

export default function RoomTimetable({ roomId, date, setDate, token, revision, endSession }) {
  const [result, setResult] = useState(null);
  const path = "/salles/" + roomId + "/emploi-du-temps?date=" + date;
  const current = result?.path === path ? result : null;
  useEffect(() => {
    if (!date) return;
    let controller;
    function refresh() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      api(path, { token, signal }).then(slots => {
        if (!signal.aborted) setResult({ path, slots });
      }).catch(err => {
        if (signal.aborted) return;
        if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
        else setResult({ path, error: err.message });
      });
    }
    refresh();
    const timer = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => { controller?.abort(); clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [date, path, revision, token, endSession]);

  return <Card className="mt-2 gap-0 rounded-lg p-5 shadow-sm" aria-labelledby="schedule-title">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <h3 id="schedule-title" className="m-0 flex items-center gap-2 text-base font-semibold">
        <CalendarClock className="size-4 text-muted-foreground" aria-hidden="true" />
        Emploi du temps de la salle
      </h3>
      {setDate && <Field label="Jour du planning" className="w-full sm:w-44">
        <Input type="date" value={date} className="h-10" onChange={e => setDate(e.target.value)} />
      </Field>}
    </div>
    {date && (!current
      ? <div className="mt-4 grid gap-2" role="status" aria-label="Chargement en cours">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full rounded-md" />)}
      </div>
      : current.error
        ? <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">{current.error}</p>
        : <div className="mt-4">
          <p className="m-0 mb-2 text-xs font-medium tracking-wider text-muted-foreground uppercase">Créneaux en heure du campus</p>
          <ul className="m-0 grid list-none gap-2 p-0" aria-label="Créneaux de la journée">
            {current.slots.map(slot => {
              const tone = slotTones[slot.etat] || slotTones.LIBRE;
              return <li key={slot.debut}
                className={cn("flex items-center justify-between gap-3 rounded-lg border border-l-4 bg-card px-3 py-2.5 text-sm", tone.bar)}>
                <span className="font-mono font-medium tabular-nums">{slot.debut.slice(11, 16)} – {slot.fin.slice(11, 16)}</span>
                <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold", tone.text)}>
                  <span aria-hidden="true" className={cn("size-1.5 rounded-full", tone.dot)} />
                  {labels[slot.etat]}
                </span>
              </li>;
            })}
          </ul>
        </div>)}
  </Card>;
}
