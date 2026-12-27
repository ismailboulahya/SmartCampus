import { useEffect, useState } from "react";
import { api } from "./api";
import CreateAdministrator from "./CreateAdministrator";
import AdminReservations from "./AdminReservations";
import AdminLostFound from "./AdminLostFound";
import AdminIncidents from "./AdminIncidents";
import { toast } from "sonner";
import { ClipboardCheck, RefreshCw, Users } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import FilterBar from "@/components/FilterBar";
import FilterChips from "@/components/FilterChips";
import ResponsiveList from "@/components/ResponsiveList";
import StatusBadge from "@/components/StatusBadge";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import ListSkeleton from "@/components/ListSkeleton";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, SelectField } from "@/components/FormField";
import { statusTone } from "@/lib/status";

const roles = { SUPERADMIN: "Super administrateur", STUDENT: "Étudiant", TEACHER: "Enseignant", ADMIN: "Administrateur",
  TECHNICIAN: "Technicien" };
const statuses = { EN_ATTENTE: "En attente", ACTIF: "Actif", REFUSE: "Refusé", BLOQUE: "Bloqué" };

const emptyFilters = { role: "", status: "", email: "" };

// Les onglets viennent de l'adresse de la page (/admin/inscriptions, /admin/comptes, /admin/reservations…).
export default function Dashboard({ session, endSession, tab }) {
  const [filters, setFilters] = useState(emptyFilters);
  const [applied, setApplied] = useState(emptyFilters);
  const [revision, setRevision] = useState(0);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [decision, setDecision] = useState(null);
  const [dialogError, setDialogError] = useState("");
  const [saving, setSaving] = useState(false);
  const review = tab === "review";
  const bookings = tab === "reservations";
  const maintenance = tab === "incidents";
  const lost = tab === "objets";
  const isRoot = session.me.role === "SUPERADMIN";

  useEffect(() => {
    if (bookings || maintenance || lost) return undefined;
    const aborter = new AbortController();
    const query = new URLSearchParams(Object.entries(applied).filter(([, value]) => value));
    const path = review ? "/admin/inscriptions" : "/admin/users?" + query;
    setRows(null);
    setError("");
    api(path, { token: session.token, signal: aborter.signal })
      .then((data) => {
        if (!aborter.signal.aborted) setRows(data);
      })
      .catch((err) => {
        if (aborter.signal.aborted) return;
        if (err.status === 401 || err.status === 403)
          endSession("Votre accès a expiré. Reconnectez-vous.");
        else setError(err.message);
      });
    return () => aborter.abort();
  }, [bookings, maintenance, lost, review, applied, revision, session.token, endSession]);

  // Changer d'onglet (par le menu) repart d'une vue propre.
  useEffect(() => {
    setFilters(emptyFilters);
    setApplied(emptyFilters);
    setDecision(null);
    setError("");
  }, [tab]);

  function retry() {
    setError("");
    setRevision((n) => n + 1);
  }

  function choose(row, to, label) {
    setDecision({ row, to, label });
    setDialogError("");
  }
  async function confirm() {
    setSaving(true);
    setDialogError("");
    const { row, to } = decision;
    try {
      const updated = await api("/admin/users/" + row.id + "/statut", {
        method: "PATCH",
        token: session.token,
        body: { from: row.status, to },
      });
      toast.success(updated.email + " · " + statuses[updated.status]);
      setDecision(null);
      setRevision((n) => n + 1);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        endSession("Votre accès a expiré. Reconnectez-vous.");
        return;
      }
      setDialogError(err.message);
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  const chips = [];
  if (applied.email) chips.push({ key: "email", label: "Adresse : " + applied.email,
    onRemove: () => { const next = { ...filters, email: "" }; setFilters(next); setApplied(next); } });
  if (applied.role) chips.push({ key: "role", label: "Profil : " + roles[applied.role],
    onRemove: () => { const next = { ...filters, role: "" }; setFilters(next); setApplied(next); } });
  if (applied.status) chips.push({ key: "status", label: "Statut : " + statuses[applied.status],
    onRemove: () => { const next = { ...filters, status: "" }; setFilters(next); setApplied(next); } });

  const filterControls = <div className="grid gap-3 lg:grid-cols-4 lg:items-end">
    <Field label="Adresse exacte">
      <Input type="email" name="email" placeholder="Adresse institutionnelle" className="h-10"
        value={filters.email} onChange={(e) => setFilters({ ...filters, email: e.target.value })} />
    </Field>
    <Field label="Profil">
      <SelectField value={filters.role} onChange={(value) => setFilters({ ...filters, role: value })}
        placeholder="Tous les profils" options={Object.entries(roles)} />
    </Field>
    <Field label="Statut">
      <SelectField value={filters.status} onChange={(value) => setFilters({ ...filters, status: value })}
        placeholder="Tous les statuts" options={Object.entries(statuses)} />
    </Field>
    <Button type="button" variant="outline" className="min-h-10 lg:w-fit"
      onClick={() => applyFilters(filters)}>Filtrer</Button>
  </div>;

  function applyFilters(next) {
    setDecision(null);
    setApplied(next);
  }

  if (bookings) return <AdminReservations token={session.token} endSession={endSession} />;
  if (maintenance) return <AdminIncidents token={session.token} endSession={endSession} />;
  if (lost) return <AdminLostFound token={session.token} endSession={endSession} />;

  return (
    <div className="grid gap-5">
      <PageHeader title={review ? "Inscriptions à traiter" : "Comptes utilisateurs"} subtitle="Administration" />

      <div className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 text-lg font-semibold">{review ? "Dossiers complets" : "Utilisateurs"}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" className="min-h-10" disabled={saving}
              onClick={() => { setDecision(null); setRevision((n) => n + 1); }}>
              <RefreshCw className="size-4" aria-hidden="true" />Actualiser
            </Button>
            {isRoot && <CreateAdministrator token={session.token} endSession={endSession}
              onCreated={() => setRevision((value) => value + 1)} />}
            {tab === "users" && <CreateAdministrator token={session.token} endSession={endSession}
              path="/admin/techniciens" title="Créer un technicien"
              onCreated={() => setRevision((value) => value + 1)} />}
          </div>
        </div>
        {!review && <form onSubmit={(event) => { event.preventDefault(); applyFilters(filters); }} className="grid gap-3">
          <FilterBar activeCount={chips.length} onClear={() => { setFilters(emptyFilters); applyFilters(emptyFilters); }}
            onApply={() => applyFilters(filters)}>
            {filterControls}
          </FilterBar>
          <FilterChips chips={chips} onClearAll={() => { setFilters(emptyFilters); applyFilters(emptyFilters); }} />
        </form>}

        {error && rows === null && <ErrorState message={error} onRetry={retry} />}
        {error && rows !== null && <ErrorState message={error} onRetry={retry} compact />}

        {rows === null && !error && <ListSkeleton rows={5} />}
        {rows?.length === 0 && <div className="rounded-xl border bg-card">
          <EmptyState icon={review ? ClipboardCheck : Users}
            title={review ? "Aucune inscription à traiter." : "Aucun compte correspondant."}
            description={!review && (applied.email || applied.role || applied.status) ? "Modifiez ou effacez les filtres." : undefined}
            action={!review && (applied.email || applied.role || applied.status)
              ? <Button variant="outline" onClick={() => { setFilters(emptyFilters); applyFilters(emptyFilters); }}>Effacer les filtres</Button>
              : undefined} />
        </div>}

        {!!rows?.length && <ResponsiveList
          rows={rows}
          rowKey={(row) => row.id}
          barClass={(row) => statusTone(row.status).bar}
          columns={[
            { key: "email", label: "Adresse institutionnelle" },
            { key: "role", label: "Profil" },
            { key: "status", label: "Statut" },
            { key: "decision", label: "Décision", className: "text-right" },
          ]}
          renderCells={(row) => [
            <span key="e" className="font-medium">{row.email}</span>,
            <span key="r" className="text-muted-foreground">{roles[row.role]}</span>,
            <StatusBadge key="s" value={row.status} label={statuses[row.status]} />,
            <div key="d" className="flex flex-wrap gap-2 lg:justify-end">
              {row.role === "SUPERADMIN" || (row.role === "ADMIN" && !isRoot) ? <span className="text-muted-foreground">—</span> : review ? (
                <>
                  <Button size="sm" className="min-h-9" disabled={saving} onClick={() => choose(row, "ACTIF", "Approuver")}>Approuver</Button>
                  <Button size="sm" variant="outline" className="min-h-9" disabled={saving} onClick={() => choose(row, "REFUSE", "Refuser")}>Refuser</Button>
                </>
              ) : row.id !== session.me.id && ["ACTIF", "BLOQUE"].includes(row.status) ? (
                <Button size="sm" variant="outline" className="min-h-9" disabled={saving}
                  onClick={() => row.status === "ACTIF"
                    ? choose(row, "BLOQUE", "Bloquer")
                    : choose(row, "ACTIF", "Débloquer")}>
                  {row.status === "ACTIF" ? "Bloquer" : "Débloquer"}
                </Button>
              ) : <span className="text-muted-foreground">—</span>}
            </div>,
          ]}
          renderCard={(row) => <div className="grid gap-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <span className="min-w-0 text-sm font-semibold break-all">{row.email}</span>
              <StatusBadge value={row.status} label={statuses[row.status]} />
            </div>
            <p className="m-0 text-sm text-muted-foreground">{roles[row.role]}</p>
            <div className="flex flex-wrap gap-2">
              {row.role === "SUPERADMIN" || (row.role === "ADMIN" && !isRoot) ? <span className="text-sm text-muted-foreground">—</span> : review ? (
                <>
                  <Button size="sm" className="min-h-10" disabled={saving} onClick={() => choose(row, "ACTIF", "Approuver")}>Approuver</Button>
                  <Button size="sm" variant="outline" className="min-h-10" disabled={saving} onClick={() => choose(row, "REFUSE", "Refuser")}>Refuser</Button>
                </>
              ) : row.id !== session.me.id && ["ACTIF", "BLOQUE"].includes(row.status) ? (
                <Button size="sm" variant="outline" className="min-h-10" disabled={saving}
                  onClick={() => row.status === "ACTIF"
                    ? choose(row, "BLOQUE", "Bloquer")
                    : choose(row, "ACTIF", "Débloquer")}>
                  {row.status === "ACTIF" ? "Bloquer" : "Débloquer"}
                </Button>
              ) : <span className="text-sm text-muted-foreground">—</span>}
            </div>
          </div>}
        />}
      </div>

      <ConfirmDialog
        open={decision != null}
        onOpenChange={(open) => { if (!open && !saving) setDecision(null); }}
        title={decision ? decision.label + " ce compte ?" : ""}
        description={decision ? decision.row.email : ""}
        confirmLabel={decision ? decision.label : "Confirmer"}
        variant={decision && decision.to !== "ACTIF" ? "destructive" : "default"}
        busy={saving}
        onConfirm={confirm}
      >
        {decision && <div className="grid gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Profil</span>
            <span className="font-medium">{roles[decision.row.role]}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Statut actuel</span>
            <StatusBadge value={decision.row.status} label={statuses[decision.row.status]} />
          </div>
        </div>}
        {dialogError && <ErrorState compact message={dialogError} />}
      </ConfirmDialog>
    </div>
  );
}
