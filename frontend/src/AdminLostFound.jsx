import { useEffect, useState } from "react";
import { api } from "./api";
import ObjetPhoto from "./ObjetPhoto";
import { campusDateTime } from "./incidentLabels";
import { dayLabel, demandeStatus, objetCategories, objetStatus, objetTypes } from "./lostLabels";
import { toast } from "sonner";
import { History, Loader2, PackageSearch, RefreshCw, Scale } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import FilterBar from "@/components/FilterBar";
import ResponsiveList from "@/components/ResponsiveList";
import StatusBadge from "@/components/StatusBadge";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import ListSkeleton from "@/components/ListSkeleton";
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

/** SC-40 : le bureau de l'administration vérifie les demandes, remet les objets et modère les annonces. */
export default function AdminLostFound({ token, endSession }) {
  const [claims, setClaims] = useState(null);
  const [ads, setAds] = useState(null);
  const [filter, setFilter] = useState("");
  const [revision, setRevision] = useState(0);
  const [decision, setDecision] = useState(null);
  const [history, setHistory] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dialogError, setDialogError] = useState("");

  function fail(err) {
    if (err.status === 401 || err.status === 403) endSession("Votre accès a expiré. Reconnectez-vous.");
    else { setError(err.message); toast.error(err.message); }
  }

  useEffect(() => {
    const controller = new AbortController();
    const options = { token, signal: controller.signal };
    setClaims(null);
    setAds(null);
    setError("");
    Promise.all([api("/admin/objets/demandes", options), api("/admin/objets" + (filter ? "?statut=" + filter : ""), options)])
      .then(([c, a]) => { if (!controller.signal.aborted) { setClaims(c); setAds(a); } })
      .catch(err => { if (!controller.signal.aborted) fail(err); });
    return () => controller.abort();
  }, [token, filter, revision]); // eslint-disable-line react-hooks/exhaustive-deps

  function retry() {
    setError("");
    setRevision(n => n + 1);
  }

  async function act(request, message) {
    setBusy(true);
    setDialogError("");
    try {
      await request();
      toast.success(message);
      setDecision(null);
      setRevision(n => n + 1);
    } catch (err) {
      if (err.status === 401 || err.status === 403) endSession("Votre accès a expiré. Reconnectez-vous.");
      else { setDialogError(err.message); fail(err); }
    } finally { setBusy(false); }
  }

  function confirm(event) {
    event.preventDefault();
    if (busy) return;
    const { kind, id, ref } = decision;
    const note = decision.note.trim();
    if (kind === "refuse") {
      act(() => api("/admin/objets/demandes/" + id + "/refus", { method: "POST", token, body: { note } }),
        ref + " · demande refusée, le demandeur est prévenu.");
    } else {
      act(() => api("/admin/objets/" + id + "/cloture", { method: "POST", token, body: { note } }),
        ref + " · annonce clôturée, l’auteur est prévenu.");
    }
  }

  async function showHistory(o) {
    if (history?.id === o.id) { setHistory(null); return; }
    try { setHistory({ id: o.id, reference: o.reference, entries: await api("/admin/objets/" + o.id + "/historique", { token }) }); }
    catch (err) { fail(err); }
  }

  const adsActions = (o) => <div className="flex flex-wrap gap-2 lg:justify-end">
    {o.statut === "OUVERT" && <Button size="sm" variant="outline" className="min-h-9" disabled={busy}
      onClick={() => { setDialogError(""); setDecision({ kind: "close", id: o.id, ref: o.reference, note: "" }); }}>Clôturer</Button>}
    <Button size="sm" variant="ghost" className="min-h-9" disabled={busy} onClick={() => showHistory(o)}>
      <History className="size-4" aria-hidden="true" />{history?.id === o.id ? "Masquer" : "Historique"}</Button>
  </div>;

  return <div className="grid gap-5">
    <PageHeader title="Objets perdus et trouvés"
      subtitle="Comparez la description du demandeur au détail caché saisi par la personne qui a trouvé l’objet. Si elle correspond, acceptez : le demandeur vient au bureau avec sa carte, puis confirmez la remise."
      actions={<Button variant="outline" size="sm" className="min-h-10" disabled={busy}
        onClick={() => { setDecision(null); setRevision(n => n + 1); }}>
        <RefreshCw className="size-4" aria-hidden="true" />Actualiser
      </Button>} />

    {error && claims === null && <ErrorState message={error} onRetry={retry} />}
    {error && claims !== null && <ErrorState message={error} onRetry={retry} compact />}

    <section className="grid gap-3">
      <h2 className="m-0 text-lg font-semibold">Demandes de restitution</h2>
      {claims === null ? !error && <ListSkeleton rows={3} /> : claims.length === 0
        ? <div className="rounded-xl border bg-card"><EmptyState icon={PackageSearch} title="Aucune demande à traiter." /></div>
        : <ul className="m-0 grid list-none gap-4 p-0 lg:grid-cols-2">
          {claims.map(d => <li className="grid gap-3 rounded-xl border bg-card p-4 shadow-sm" key={d.id}>
            {d.objet.photo && <ObjetPhoto id={d.objet.id} token={token} alt={d.objet.titre} />}
            <div>
              <p className="m-0 text-xs font-medium tracking-wider text-muted-foreground uppercase">{d.objet.reference} · demande du {campusDateTime(d.dateDemande)}</p>
              <h3 className="m-0 mt-1 text-base font-semibold">{d.objet.titre}</h3>
              <p className="m-0 mt-1 text-sm text-muted-foreground">{objetCategories[d.objet.categorie]} · {d.objet.lieu} · trouvé le {dayLabel(d.objet.date)}</p>
              <div className="mt-2">
                <StatusBadge value={d.statut === "ACCEPTEE" ? "CONFIRMEE" : "EN_ATTENTE"} label={demandeStatus[d.statut]} />
              </div>
            </div>
            <div className="grid gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-2">
              <div>
                <h4 className="m-0 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  <Scale className="size-3.5" aria-hidden="true" />Détail caché (déclarant)
                </h4>
                <p className="m-0 mt-1 text-sm">{d.detailCache}</p>
              </div>
              <div>
                <h4 className="m-0 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Description de {d.demandeur || d.demandeurEmail}</h4>
                <p className="m-0 mt-1 text-sm">{d.preuve}</p>
                <small className="mt-1 block text-xs text-muted-foreground">{d.demandeurEmail}</small>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {d.statut === "EN_ATTENTE" ? <>
                <Button size="sm" className="min-h-10" disabled={busy} onClick={() => act(
                  () => api("/admin/objets/demandes/" + d.id + "/acceptation", { method: "POST", token }),
                  d.objet.reference + " · demande acceptée : " + d.demandeurEmail + " est invité à venir au bureau.")}>
                  Accepter</Button>
                <Button size="sm" variant="outline" className="min-h-10" disabled={busy}
                  onClick={() => { setDialogError(""); setDecision({ kind: "refuse", id: d.id, ref: d.objet.reference, note: "" }); }}>
                  Refuser</Button>
              </> : <>
                <Button size="sm" className="min-h-10" disabled={busy} onClick={() => act(
                  () => api("/admin/objets/demandes/" + d.id + "/restitution", { method: "POST", token }),
                  d.objet.reference + " · objet remis à " + d.demandeurEmail + ".")}>
                  Remis au propriétaire (carte vérifiée)</Button>
                <Button size="sm" variant="outline" className="min-h-10" disabled={busy}
                  onClick={() => { setDialogError(""); setDecision({ kind: "refuse", id: d.id, ref: d.objet.reference,
                    note: "Le demandeur ne s’est pas présenté ou sa carte ne correspond pas." }); }}>
                  Annuler l’acceptation</Button>
              </>}
            </div>
          </li>)}
        </ul>}
    </section>

    <section className="grid gap-3">
      <h2 className="m-0 text-lg font-semibold">Annonces</h2>
      <FilterBar activeCount={filter ? 1 : 0} onClear={() => { setFilter(""); setDecision(null); }}
        onApply={() => setDecision(null)} title="Filtrer par statut">
        <div className="grid gap-3 lg:flex lg:items-end">
          <Field label="Statut" className="lg:w-80">
            <SelectField value={filter} onChange={e => { setFilter(e); setDecision(null); }}
              placeholder="Actives (ouvertes et en vérification)" options={Object.entries(objetStatus)} />
          </Field>
        </div>
      </FilterBar>
      {ads === null ? !error && <ListSkeleton rows={4} /> : ads.length === 0
        ? <div className="rounded-xl border bg-card"><EmptyState icon={PackageSearch} title="Aucune annonce."
          description={filter ? "Aucune annonce ne correspond à ce statut." : undefined} /></div>
        : <ResponsiveList
          rows={ads}
          rowKey={({ objet }) => objet.id}
          barClass={({ objet }) => statusTone(objet.statut).bar}
          columns={[
            { key: "annonce", label: "Annonce" },
            { key: "objet", label: "Objet" },
            { key: "lieu", label: "Lieu" },
            { key: "statut", label: "Statut" },
            { key: "decision", label: "Décision", className: "text-right" },
          ]}
          renderCells={({ objet: o, auteur, detailCache, demandesEnAttente }) => [
            <div key="a"><span className="font-mono font-semibold text-brand-700 dark:text-brand-400">{o.reference}</span>
              <span className="block text-xs text-muted-foreground">{dayLabel(o.date)}</span></div>,
            <div key="o" className="max-w-xs">
              <span className="flex flex-wrap items-center gap-1.5"><StatusBadge value={o.type} label={objetTypes[o.type]} />
                <strong className="font-semibold">{o.titre}</strong></span>
              <span className="mt-1 block text-xs text-muted-foreground">{objetCategories[o.categorie]} · par {auteur}</span>
              {detailCache && <span className="mt-1 block text-xs text-muted-foreground">Détail caché : {detailCache}</span>}
            </div>,
            <span key="l" className="text-muted-foreground">{o.lieu}{o.salle && " · " + o.salle}</span>,
            <div key="s" className="grid gap-1.5">
              <StatusBadge value={o.statut} label={objetStatus[o.statut]} />
              {demandesEnAttente > 0 && <span className="text-xs text-muted-foreground">{demandesEnAttente} demande(s) en attente</span>}
            </div>,
            adsActions(o),
          ]}
          renderCard={({ objet: o, auteur, detailCache, demandesEnAttente }) => <div className="grid gap-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className="font-mono text-sm font-semibold text-brand-700 dark:text-brand-400">{o.reference}</span>
                <span className="block text-xs text-muted-foreground">{dayLabel(o.date)}</span>
              </div>
              <StatusBadge value={o.statut} label={objetStatus[o.statut]} />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge value={o.type} label={objetTypes[o.type]} />
              <strong className="text-sm font-semibold">{o.titre}</strong>
            </div>
            <p className="m-0 text-xs text-muted-foreground">{objetCategories[o.categorie]} · par {auteur}</p>
            {detailCache && <p className="m-0 text-xs text-muted-foreground">Détail caché : {detailCache}</p>}
            <p className="m-0 text-sm text-muted-foreground">{o.lieu}{o.salle && " · " + o.salle}</p>
            {demandesEnAttente > 0 && <p className="m-0 text-xs text-muted-foreground">{demandesEnAttente} demande(s) en attente</p>}
            {adsActions(o)}
          </div>}
        />}
    </section>

    <Dialog open={decision != null} onOpenChange={(open) => { if (!open && !busy) setDecision(null); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        {decision && <>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">
              {decision.kind === "refuse" ? "Refuser la demande" : "Clôturer l’annonce"} · {decision.ref}
            </DialogTitle>
            <DialogDescription>Le motif est communiqué par e-mail.</DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={confirm}>
            <Field label="Motif communiqué par e-mail">
              <Input required maxLength={500} value={decision.note} className="h-10"
                onChange={e => setDecision({ ...decision, note: e.target.value })} />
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

    <Dialog open={history != null} onOpenChange={(open) => { if (!open) setHistory(null); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        {history && <>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Historique · {history.reference}</DialogTitle>
            <DialogDescription>Étapes de traitement de cette annonce.</DialogDescription>
          </DialogHeader>
          <ul className="m-0 grid list-none gap-2 p-0">
            {history.entries.map((h, n) => <li key={n} className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
              <span className="text-muted-foreground">{campusDateTime(h.dateAction)}</span>
              <span className="font-medium"> · {objetStatus[h.statut]} · {h.auteur}</span>
              {h.note && <span className="block text-muted-foreground">{h.note}</span>}
            </li>)}
          </ul>
        </>}
      </DialogContent>
    </Dialog>
  </div>;
}
