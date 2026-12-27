import { useEffect, useState } from "react";
import { api } from "./api";
import { campusToday, periodLabel } from "./RoomTimetable";
import { isActive, reservationStatus } from "./reservationStatus";
import { campusDateTime, incidentPriorities, incidentStatus, incidentTypes } from "./incidentLabels";
import { toast } from "sonner";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  CalendarClock,
  ChevronRight,
  ClipboardCheck,
  FileWarning,
  Loader2,
  PackageSearch,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import StatusBadge from "@/components/StatusBadge";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import ListSkeleton from "@/components/ListSkeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Date du jour en français, heure du campus : « Samedi 27 décembre 2026 ». */
function campusDateLabel() {
  const text = new Date().toLocaleDateString("fr-FR", {
    timeZone: "Africa/Casablanca", weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Heure d'un créneau local de l'API : « 10:00 ». */
function clock(local) {
  return local.slice(11, 16);
}

/** Libellé court d'une réservation en attente : « 27/12 10:00 ». */
function shortSlot(local) {
  return local.slice(8, 10) + "/" + local.slice(5, 7) + " " + clock(local);
}

function hours(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? h + " h " + String(m).padStart(2, "0") : h + " h";
}

/** Jauge d'utilisation d'un quota, dans les couleurs de l'application. */
function Meter({ label, value, max, text }) {
  const percent = Math.min(100, Math.round((value / max) * 100));
  return <div>
    <div className="mb-1 flex justify-between gap-2 text-sm"><span>{label}</span><strong>{text}</strong></div>
    <div className="h-2.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <span className={cn("block h-full rounded-full bg-brand-600", percent >= 100 && "bg-brand-700")} style={{ width: percent + "%" }} />
    </div>
  </div>;
}

function Shortcut({ title, text, onClick, icon: Icon }) {
  return <button
    type="button"
    onClick={onClick}
    className="flex w-full items-start gap-3 rounded-lg border border-border bg-card p-3 text-left transition-all duration-150 hover:border-brand-400 hover:shadow-md motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
  >
    {Icon && <Icon className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />}
    <span className="grid min-w-0 gap-0.5">
      <strong className="text-sm font-semibold">{title}</strong>
      <span className="text-xs text-muted-foreground">{text}</span>
    </span>
    <ArrowRight className="ml-auto mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
  </button>;
}

function AlertBanner({ children, action }) {
  return <div role="status" className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 border-l-4 border-l-red-600 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
    <TriangleAlert className="size-5 shrink-0" aria-hidden="true" />
    <span className="min-w-0 flex-1">{children}</span>
    {action}
  </div>;
}

function Panel({ title, className, children }) {
  return <Card className={cn("gap-0 rounded-lg shadow-sm", className)}>
    <CardHeader className="px-5 pb-3">
      <CardTitle className="text-base font-semibold">{title}</CardTitle>
    </CardHeader>
    <CardContent className="gap-3 px-5">{children}</CardContent>
  </Card>;
}

/** Accueil étudiant / enseignant : aujourd'hui, à venir, ma semaine et raccourcis. */
function MemberHome({ session, go, endSession }) {
  const token = session.token;
  const teacher = session.me.role === "TEACHER";
  const [items, setItems] = useState(null);
  const [quota, setQuota] = useState(null);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const options = { token, signal: controller.signal };
    api("/reservations", options).then(data => { if (!controller.signal.aborted) setItems(data); })
      .catch(err => {
        if (controller.signal.aborted) return;
        if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
        else setError(err.message);
      });
    // La jauge est un complément : si elle est indisponible, le reste de l'accueil s'affiche.
    api("/reservations/quota", options).then(data => { if (!controller.signal.aborted) setQuota(data); })
      .catch(() => {});
    return () => controller.abort();
  }, [token, revision, endSession]);

  function retry() {
    setError("");
    setItems(null);
    setQuota(null);
    setRevision(n => n + 1);
  }

  async function checkIn(id) {
    setBusy(true);
    setError("");
    try {
      await api("/reservations/" + id + "/presence", { method: "POST", token });
      toast.success("Présence confirmée. Bonne séance !");
      setRevision(n => n + 1);
    } catch (err) {
      if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
      else { setError(err.message); toast.error(err.message); }
    } finally { setBusy(false); }
  }

  const today = campusToday();
  const active = items?.filter(r => isActive(r.statut)) ?? [];
  const todays = active.filter(r => r.debut.slice(0, 10) === today);
  const upcoming = active.filter(r => r.debut.slice(0, 10) > today).slice(0, 3);
  const attention = items?.filter(r => ["REMPLACEE", "REFUSEE", "LIBEREE"].includes(r.statut)) ?? [];
  const waiting = active.filter(r => r.statut === "EN_ATTENTE").length;

  const stats = [
    ["Réservations à venir", items ? active.length : null, CalendarCheck, "primary"],
    ["Aujourd’hui", items ? todays.length : null, CalendarClock, "info"],
    ["En attente de validation", items ? waiting : null, ClipboardCheck, "warning"],
  ];

  return <>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {stats.map(([label, value, Icon, accent]) => <StatCard key={label} label={label} accent={error ? "neutral" : accent} icon={Icon}
        value={error ? "—" : value === null ? <Skeleton className="h-7 w-12" aria-hidden="true" /> : value} />)}
    </div>
    {error && <ErrorState message={error} onRetry={retry} />}
    {attention.length > 0 && <AlertBanner action={
      <button type="button" className="font-semibold underline underline-offset-2" onClick={() => go("/mes-reservations")}>Voir le détail</button>
    }>
      {attention.length === 1 ? "Une réservation a été remplacée, refusée ou libérée." : attention.length + " réservations ont été remplacées, refusées ou libérées."}
    </AlertBanner>}
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Aujourd’hui" className="border-t-4 border-t-brand-600">
        {items === null ? !error && <ListSkeleton rows={2} /> : todays.length === 0
          ? <EmptyState compact icon={CalendarClock} title="Aucune réservation aujourd’hui." />
          : <>
            <p className="m-0 text-sm text-muted-foreground">Confirmez votre présence entre 15 min avant et 15 min après le début, sinon la salle est libérée.</p>
            <ul className="m-0 grid list-none gap-0 p-0">
              {todays.map(r => <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 last:border-b-0 last:pb-0">
                <div className="min-w-0 text-sm"><strong>{r.salle}</strong>{r.batiment && " · " + r.batiment}<br />
                  <span className="text-muted-foreground">{periodLabel(r.debut, r.fin)}</span></div>
                {r.statut === "CONFIRMEE" && !r.presenceConfirmee
                  ? <Button className="min-h-10" disabled={busy} onClick={() => checkIn(r.id)}>
                    {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Je suis présent(e)
                  </Button>
                  : <StatusBadge value={r.presenceConfirmee ? "CONFIRMEE" : r.statut}
                    label={r.presenceConfirmee ? "Présence confirmée" : reservationStatus[r.statut]} />}
              </li>)}
            </ul>
          </>}
      </Panel>

      <Panel title="Prochaines réservations">
        {items === null ? !error && <ListSkeleton rows={2} /> : upcoming.length === 0
          ? <EmptyState compact icon={CalendarCheck} title="Rien de prévu pour l’instant." />
          : <ul className="m-0 grid list-none gap-0 p-0">
            {upcoming.map(r => <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0">
              <div className="min-w-0 text-sm"><strong>{r.salle}</strong>{r.batiment && " · " + r.batiment}<br />
                <span className="text-muted-foreground">{periodLabel(r.debut, r.fin)}</span></div>
              <StatusBadge value={r.statut} label={reservationStatus[r.statut]} />
            </li>)}
          </ul>}
        <button type="button" className="inline-flex min-h-11 items-center gap-1.5 self-start rounded text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => go("/mes-reservations")}>
          Toutes mes réservations <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </Panel>

      <Panel title={teacher ? "Mes règles de réservation" : "Ma semaine"}>
        {quota && (teacher ? <ul className="m-0 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>Pas de quota hebdomadaire pour les enseignants.</li>
          <li>Réservation jusqu’à {quota.horizonJours} jours à l’avance.</li>
          <li>Priorité sur les réservations étudiantes, plus de 24 h avant le début.</li>
          <li>Séances régulières : cochez « Répéter ce créneau chaque semaine » en réservant.</li>
        </ul> : <>
          <Meter label="Heures réservées cette semaine" value={quota.minutesCetteSemaine}
            max={quota.heuresMaxParSemaine * 60} text={hours(quota.minutesCetteSemaine) + " / " + quota.heuresMaxParSemaine + " h"} />
          <Meter label="Réservations à venir" value={quota.reservationsAVenir} max={quota.reservationsAVenirMax}
            text={quota.reservationsAVenir + " / " + quota.reservationsAVenirMax} />
          <p className="m-0 text-sm text-muted-foreground">Au-delà, votre demande attend la validation d’un administrateur.
            Réservation jusqu’à {quota.horizonJours} jours à l’avance.</p>
        </>)}
        {waiting > 0 && <p className="m-0 text-sm text-muted-foreground">{waiting === 1 ? "1 demande attend" : waiting + " demandes attendent"} la validation d’un administrateur.</p>}
      </Panel>

      <Panel title="Raccourcis">
        <div className="grid gap-2">
          <Shortcut icon={Building2} title="Réserver une salle" text="Choisissez un créneau, la liste ne montre que les salles libres."
            onClick={() => go("/salles")} />
          {teacher && <Shortcut icon={CalendarClock} title="Réserver chaque semaine" text="Ouvrez une salle, puis cochez « Répéter ce créneau »."
            onClick={() => go("/salles")} />}
          <Shortcut icon={CalendarCheck} title="Mes réservations" text="Modifier, annuler, suivre vos demandes." onClick={() => go("/mes-reservations")} />
          {/* SC-53 : signaler une panne et suivre ses signalements. */}
          <Shortcut icon={FileWarning} title="Signaler un incident" text="Équipement en panne, fuite, dégradation : suivez ensuite vos signalements."
            onClick={() => go("/signalements")} />
          {/* LOST : chercher ou déclarer un objet perdu ou trouvé. */}
          <Shortcut icon={PackageSearch} title="Objets perdus et trouvés" text="Cherchez un objet perdu ou déclarez un objet trouvé."
            onClick={() => go("/objets")} />
        </div>
      </Panel>
    </div>
  </>;
}

const registrationRoles = { STUDENT: "Étudiant", TEACHER: "Enseignant" };

/** Fusionne toutes les demandes en attente en une seule liste, la plus ancienne d'abord. */
function pendingItems({ requests, registrations, incidents, claims }) {
  const items = [];
  requests.forEach(r => items.push({
    key: "reservation-" + r.id, kind: "Réservation",
    title: r.salle + (r.batiment ? " · " + r.batiment : ""),
    detail: r.titulaire, when: shortSlot(r.debut), sort: new Date(r.debut).getTime(),
    page: "/admin/reservations",
  }));
  incidents.filter(i => !i.technicien).forEach(i => items.push({
    key: "incident-" + i.id, kind: "Incident",
    title: i.salle + (i.batiment ? " · " + i.batiment : ""),
    detail: i.reference + " · " + (incidentTypes[i.type] || "Incident") + " · " + (incidentPriorities[i.priorite] || ""),
    when: campusDateTime(i.dateDeclaration), sort: Date.parse(i.dateDeclaration),
    page: "/admin/incidents",
  }));
  claims.forEach(d => items.push({
    key: "restitution-" + d.id, kind: "Restitution",
    title: d.objet?.titre || d.objet?.reference || "Objet",
    detail: d.demandeur || d.demandeurEmail || "",
    when: campusDateTime(d.dateDemande), sort: Date.parse(d.dateDemande),
    page: "/admin/objets",
  }));
  registrations.forEach(u => items.push({
    key: "inscription-" + u.id, kind: "Inscription",
    title: u.email, detail: registrationRoles[u.role] || u.role, when: "", sort: null,
    page: "/admin/inscriptions",
  }));
  // Date inconnue (inscriptions) : en fin de liste.
  return items.sort((a, b) => (a.sort ?? Infinity) - (b.sort ?? Infinity));
}

/** Accueil administrateur : ce qui attend une décision, la journée et les incidents récents. */
function AdminHome({ session, go, endSession }) {
  const token = session.token;
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const options = { token, signal: controller.signal };
    Promise.all([api("/admin/reservations?statut=EN_ATTENTE", options), api("/admin/inscriptions", options),
      api("/admin/reservations", options), api("/admin/incidents", options),
      api("/admin/objets/demandes?statut=EN_ATTENTE", options)])
      .then(([requests, registrations, bookings, incidents, claims]) => {
        if (controller.signal.aborted) return;
        setData({ requests, registrations, bookings, incidents, claims });
      })
      .catch(err => {
        if (controller.signal.aborted) return;
        if (err.status === 401 || err.status === 403) endSession("Votre accès a expiré. Reconnectez-vous.");
        else setError(err.message);
      });
    return () => controller.abort();
  }, [token, revision, endSession]);

  function retry() {
    setError("");
    setData(null);
    setRevision(n => n + 1);
  }

  // Lien interne : un clic simple navigue sans recharger la page.
  function link(page) {
    return (event) => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      go(page);
    };
  }

  const today = campusToday();
  const todayBookings = data ? data.bookings.filter(r => isActive(r.statut) && r.debut.slice(0, 10) === today) : [];
  const pending = data ? pendingItems(data) : [];
  const recentIncidents = data
    ? [...data.incidents].sort((a, b) => Date.parse(b.dateDeclaration) - Date.parse(a.dateDeclaration)).slice(0, 5)
    : [];
  const critical = data ? data.incidents.filter(i => i.priorite === "CRITIQUE") : [];

  // [libellé, valeur, texte à zéro, page, icône, ton]
  const stats = [
    ["Réservations à traiter", data?.requests.length, "Rien à traiter", "/admin/reservations", CalendarCheck, "primary"],
    ["Inscriptions à valider", data?.registrations.length, "Rien à traiter", "/admin/inscriptions", ClipboardCheck, "info"],
    ["Incidents à traiter", data ? data.incidents.filter(i => !i.technicien).length : undefined, "Rien à traiter", "/admin/incidents", Wrench, "danger"],
    ["Restitutions", data?.claims.length, "Rien à traiter", "/admin/objets", PackageSearch, "warning"],
    ["Aujourd'hui", data ? todayBookings.length : undefined, "Aucune réservation", "/admin/reservations", CalendarClock, "success"],
  ];

  return <>
    {error && <ErrorState message={error} onRetry={retry} />}
    {!!critical.length && <AlertBanner action={
      <button type="button" className="font-semibold underline underline-offset-2" onClick={() => go("/admin/incidents")}>Traiter maintenant</button>
    }>
      {critical.length === 1 ? "1 incident critique est ouvert" : critical.length + " incidents critiques sont ouverts"}
      {" : "}{critical.slice(0, 3).map(i => i.reference + " (" + i.salle + ")").join(", ")}.
    </AlertBanner>}
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {stats.map(([label, value, zeroHint, href, Icon, accent]) => <StatCard key={label} label={label} icon={Icon}
        accent={error ? "neutral" : accent}
        value={error ? "—" : data ? value : <Skeleton className="h-7 w-12" aria-hidden="true" />}
        hint={data && value === 0 ? zeroHint : undefined}
        href={href} onClick={() => go(href)} />)}
    </div>
    {!error && <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="À traiter" className="lg:row-span-2">
        {data === null ? <ListSkeleton rows={4} /> : pending.length === 0
          ? <EmptyState compact icon={ClipboardCheck} title="Rien à traiter. L’essentiel est fait." />
          : <>
            <p className="m-0 text-sm text-muted-foreground">Toutes les demandes en attente, la plus ancienne d’abord.</p>
            <ul className="m-0 grid list-none gap-0 p-0">
              {pending.slice(0, 8).map(item => <li key={item.key} className="border-b border-border last:border-b-0">
                <a href={item.page} onClick={link(item.page)}
                  className="-mx-2 flex items-start justify-between gap-3 rounded-lg px-2 py-3 transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="grid min-w-0 gap-0.5">
                    <span className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
                      <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">{item.kind}</span>
                      <strong className="min-w-0 truncate">{item.title}</strong>
                    </span>
                    <span className="text-xs text-muted-foreground">{item.detail}{item.when && " · " + item.when}</span>
                  </span>
                  <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </a>
              </li>)}
            </ul>
            {pending.length > 8 && <p className="m-0 text-xs text-muted-foreground">{pending.length - 8} autres demandes en attente.</p>}
          </>}
      </Panel>

      <Panel title="Aujourd'hui">
        {data === null ? <ListSkeleton rows={3} /> : todayBookings.length === 0
          ? <EmptyState compact icon={CalendarClock} title="Aucune réservation aujourd'hui." />
          : <ol className="m-0 grid list-none gap-0 p-0">
            {todayBookings.map(r => <li key={r.id} className="flex items-start gap-3 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0">
              <span className="w-12 shrink-0 text-sm font-semibold tabular-nums">{clock(r.debut)}</span>
              <div className="min-w-0 flex-1 border-l-2 border-border pl-3 text-sm">
                <strong>{r.salle}</strong>{r.batiment && " · " + r.batiment}
                <p className="m-0 text-xs text-muted-foreground">{clock(r.debut)} – {clock(r.fin)} · {r.titulaire}</p>
              </div>
              <StatusBadge value={r.statut} label={reservationStatus[r.statut]} />
            </li>)}
          </ol>}
      </Panel>

      <Panel title="Incidents récents">
        {data === null ? <ListSkeleton rows={3} /> : recentIncidents.length === 0
          ? <EmptyState compact icon={Wrench} title="Aucun incident ouvert." />
          : <ul className="m-0 grid list-none gap-0 p-0">
            {recentIncidents.map(i => <li key={i.id} className="border-b border-border last:border-b-0">
              <a href="/admin/incidents" onClick={link("/admin/incidents")}
                className="-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 py-3 transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className="grid min-w-0 gap-0.5 text-sm">
                  <strong className="truncate">{i.salle}{i.batiment && " · " + i.batiment}</strong>
                  <span className="text-xs text-muted-foreground">{i.reference} · {i.technicien || "Non assigné"}</span>
                </span>
                <StatusBadge value={i.statut} label={incidentStatus[i.statut]} />
              </a>
            </li>)}
          </ul>}
      </Panel>
    </div>}
  </>;
}

/** Accueil technicien (SC-50) : ce qui l'attend, les plus urgentes d'abord. */
function TechnicianHome({ session, go, endSession }) {
  const token = session.token;
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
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

  const open = items?.filter(i => i.statut === "SIGNALE" || i.statut === "EN_COURS") ?? [];
  const stats = [
    ["À commencer", items && open.filter(i => i.statut === "SIGNALE").length, "info"],
    ["En cours", items && open.filter(i => i.statut === "EN_COURS").length, "primary"],
    ["Critiques ouvertes", items && open.filter(i => i.priorite === "CRITIQUE").length, "danger"],
  ];

  return <>
    {error && <ErrorState message={error} onRetry={retry} />}
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {stats.map(([label, value, accent]) => <StatCard key={label} label={label} accent={error ? "neutral" : accent} icon={Wrench}
        value={error ? "—" : value === null ? <Skeleton className="h-7 w-12" aria-hidden="true" /> : value} />)}
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Prochaines interventions" className="border-t-4 border-t-brand-600">
        {items === null ? !error && <ListSkeleton rows={2} /> : open.length === 0
          ? <EmptyState compact icon={Wrench} title="Aucune intervention en attente." />
          : <ul className="m-0 grid list-none gap-0 p-0">
            {open.slice(0, 4).map(i => <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0">
              <div className="min-w-0 text-sm"><strong>{i.salle}</strong>{i.batiment && " · " + i.batiment}<br />
                <span className="text-muted-foreground">{i.reference} · {i.description}</span></div>
              <StatusBadge value={i.statut} label={i.statut === "SIGNALE" ? "À commencer" : "En cours"} />
            </li>)}
          </ul>}
        <button type="button" className="inline-flex min-h-11 items-center gap-1.5 self-start rounded text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => go("/interventions")}>
          Toutes mes interventions <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </Panel>
      <Panel title="Raccourcis">
        <div className="grid gap-2">
          <Shortcut icon={Wrench} title="Mes interventions" text="Commencer une intervention ou la déclarer résolue."
            onClick={() => go("/interventions")} />
          <Shortcut icon={Building2} title="Salles" text="Consulter les salles, leurs équipements et leur planning." onClick={() => go("/salles")} />
        </div>
      </Panel>
    </div>
  </>;
}

export default function Home({ session, go, endSession }) {
  const { me } = session;
  const admin = me.role === "ADMIN" || me.role === "SUPERADMIN";
  // Le compte super administrateur utilise « Super » comme prénom d'attente : « Bonjour » seul.
  const rawFirstName = (me.firstName || "").trim();
  const firstName = me.role === "SUPERADMIN" || rawFirstName.toLowerCase() === "super" ? "" : rawFirstName;
  return <div className="grid gap-5">
    <PageHeader title={"Bonjour" + (firstName ? " " + firstName : "")} subtitle={campusDateLabel()} />
    {admin ? <AdminHome session={session} go={go} endSession={endSession} />
      : me.role === "TECHNICIAN" ? <TechnicianHome session={session} go={go} endSession={endSession} />
      : <MemberHome session={session} go={go} endSession={endSession} />}
  </div>;
}
