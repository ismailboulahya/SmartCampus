import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import ObjetPhoto from "./ObjetPhoto";
import { campusToday } from "./RoomTimetable";
import { campusDateTime } from "./incidentLabels";
import {
  dayLabel, demandeStatus, objetCategories, objetStatus, objetTypes, photoError, uploadPhoto,
} from "./lostLabels";
import { toast } from "sonner";
import {
  Check,
  ImageMinus,
  ImagePlus,
  Loader2,
  Megaphone,
  PackageSearch,
  Send,
  Trash2,
  X,
} from "lucide-react";
import PageHeader from "@/components/PageHeader";
import FilterBar from "@/components/FilterBar";
import FilterChips from "@/components/FilterChips";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import ListSkeleton from "@/components/ListSkeleton";
import Pagination from "@/components/Pagination";
import ConfirmDialog from "@/components/ConfirmDialog";
import StatusBadge from "@/components/StatusBadge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, SelectField } from "@/components/FormField";
import DateField from "@/components/DateField";
import { cn } from "@/lib/utils";

const emptyFilters = { type: "", categorie: "", q: "", lieu: "", du: "", au: "" };
const emptyForm = { type: "PERDU", categorie: "", titre: "", description: "", lieu: "", salleId: "", date: "", detailCache: "" };

const tabs = [["search", "Rechercher"], ["declare", "Déclarer un objet"], ["mine", "Mes annonces"], ["claims", "Mes demandes"]];

/** SC-38, SC-39, SC-40, SC-56 : objets perdus et trouvés, côté étudiant et enseignant. */
export default function LostFound({ token, endSession }) {
  const [tab, setTab] = useState("search");
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  function fail(err) {
    if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
    else { setError(err.message); toast.error(err.message); }
  }
  function show(value) {
    setTab(value);
    setError("");
  }

  return <div className="grid gap-5">
    <PageHeader title="Objets perdus et trouvés"
      subtitle="Vous avez perdu quelque chose ? Cherchez parmi les objets trouvés ou publiez une annonce. Vous avez trouvé un objet ? Déclarez-le, puis déposez-le au bureau de l’administration. Vos coordonnées ne sont jamais affichées." />
    <Tabs value={tab} onValueChange={show} className="min-w-0">
      <TabsList aria-label="Objets perdus et trouvés"
        className="grid h-auto w-full min-w-0 grid-cols-2 gap-1 sm:inline-flex sm:w-fit sm:grid-cols-none">
        {tabs.map(([key, label]) => <TabsTrigger key={key} value={key} className="min-h-10 px-3 text-sm">
          {label}
        </TabsTrigger>)}
      </TabsList>
    </Tabs>
    {error && <ErrorState message={error} compact />}
    {tab === "search" && <Search token={token} fail={fail} setError={setError} revision={revision}
      onChange={() => setRevision(n => n + 1)} onDeclare={() => setTab("declare")} />}
    {tab === "declare" && <Declare token={token} fail={fail} setError={setError}
      onDone={() => setRevision(n => n + 1)} />}
    {tab === "mine" && <Mine token={token} fail={fail} setError={setError} revision={revision}
      onChange={() => setRevision(n => n + 1)} />}
    {tab === "claims" && <Claims token={token} fail={fail} revision={revision} />}
  </div>;
}

/** Carte publique d'une annonce : jamais l'auteur ni le détail caché. */
function ObjetCard({ o, token, children }) {
  return <li className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm">
    {o.photo && <div className="p-3 pb-0"><ObjetPhoto id={o.id} token={token} alt={o.titre} /></div>}
    <div className="grid flex-1 content-start gap-2 p-4">
      <p className="m-0 text-xs font-medium tracking-wider text-muted-foreground uppercase">{o.reference} · {dayLabel(o.date)}</p>
      <h2 className="m-0 text-base font-semibold">{o.titre}</h2>
      <div className="flex flex-wrap gap-1.5">
        <StatusBadge value={o.type} label={objetTypes[o.type]} />
        <StatusBadge value={o.statut} label={objetStatus[o.statut]} />
      </div>
      <p className="m-0 text-sm text-muted-foreground">{objetCategories[o.categorie]} · {o.lieu}{o.salle && " (salle " + o.salle + ")"}</p>
      <p className="m-0 text-sm">{o.description}</p>
      {children}
    </div>
  </li>;
}

function Search({ token, fail, setError, revision, onChange, onDeclare }) {
  const [filters, setFilters] = useState(emptyFilters);
  const [applied, setApplied] = useState(emptyFilters);
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams(Object.entries({ ...applied, page }).filter(([, v]) => v !== ""));
    setResult(null);
    api("/objets?" + query, { token, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setResult(data); })
      .catch(err => { if (!controller.signal.aborted) fail(err); });
    return () => controller.abort();
  }, [applied, page, token, revision]); // eslint-disable-line react-hooks/exhaustive-deps

  function applyFilters(next) {
    setError("");
    setPage(0);
    setApplied({ ...next, q: next.q.trim(), lieu: next.lieu.trim() });
  }

  function resetFilters(next = emptyFilters) {
    setFilters(next);
    applyFilters(next);
  }

  const chips = [];
  if (applied.type) chips.push({ key: "type", label: "Type : " + objetTypes[applied.type],
    onRemove: () => resetFilters({ ...filters, type: "" }) });
  if (applied.categorie) chips.push({ key: "categorie", label: "Catégorie : " + objetCategories[applied.categorie],
    onRemove: () => resetFilters({ ...filters, categorie: "" }) });
  if (applied.q) chips.push({ key: "q", label: "Mot-clé : " + applied.q,
    onRemove: () => resetFilters({ ...filters, q: "" }) });
  if (applied.lieu) chips.push({ key: "lieu", label: "Lieu : " + applied.lieu,
    onRemove: () => resetFilters({ ...filters, lieu: "" }) });
  if (applied.du) chips.push({ key: "du", label: "Du : " + dayLabel(applied.du),
    onRemove: () => resetFilters({ ...filters, du: "" }) });
  if (applied.au) chips.push({ key: "au", label: "Au : " + dayLabel(applied.au),
    onRemove: () => resetFilters({ ...filters, au: "" }) });

  async function openAd(id) {
    setDialogError("");
    if (open?.objet.id === id) { setOpen(null); return; }
    try { setOpen({ ...(await api("/objets/" + id, { token })), proof: "", claiming: false, finding: false }); }
    catch (err) { fail(err); }
  }

  async function claim(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setDialogError("");
    try {
      const reply = await api("/objets/" + open.objet.id + "/demandes", { method: "POST", token, body: { preuve: open.proof.trim() } });
      toast.success("Demande envoyée pour " + reply.reference + ". Un administrateur compare votre description à l’objet "
        + "et vous répond par e-mail. Suivi : onglet « Mes demandes ».");
      setOpen(null);
      onChange();
    } catch (err) { fail(err); setDialogError(err.message); }
    finally { setBusy(false); }
  }

  async function reportFound() {
    if (busy) return;
    setBusy(true);
    setDialogError("");
    try {
      await api("/objets/" + open.objet.id + "/trouve", { method: "POST", token });
      toast.success("Merci ! L’auteur de l’annonce est prévenu. Déposez l’objet au bureau de l’administration en citant la "
        + "référence " + open.objet.reference + ".");
      setOpen(null);
    } catch (err) { fail(err); setDialogError(err.message); }
    finally { setBusy(false); }
  }

  const filterControls = <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7 lg:items-end">
    <Field label="Type" className="min-w-0">
      <SelectField value={filters.type} onChange={value => setFilters({ ...filters, type: value })}
        placeholder="Perdus et trouvés" options={Object.entries(objetTypes).map(([k, v]) => [k, v + "s"])} />
    </Field>
    <Field label="Catégorie" className="min-w-0">
      <SelectField value={filters.categorie} onChange={value => setFilters({ ...filters, categorie: value })}
        placeholder="Toutes" options={Object.entries(objetCategories)} />
    </Field>
    <Field label="Mot-clé" className="min-w-0">
      <Input className="h-10" value={filters.q} placeholder="Ex. : téléphone"
        onChange={e => setFilters({ ...filters, q: e.target.value })} />
    </Field>
    <Field label="Lieu" className="min-w-0">
      <Input className="h-10" value={filters.lieu} placeholder="Ex. : bibliothèque"
        onChange={e => setFilters({ ...filters, lieu: e.target.value })} />
    </Field>
    <Field label="Du" className="min-w-0">
      <DateField value={filters.du} max={campusToday()} ariaLabel="Du"
        onChange={value => setFilters({ ...filters, du: value })} />
    </Field>
    <Field label="Au" className="min-w-0">
      <DateField value={filters.au} max={campusToday()} ariaLabel="Au"
        onChange={value => setFilters({ ...filters, au: value })} />
    </Field>
    <Button type="button" className="min-h-10 w-full sm:col-span-2 lg:col-span-1" onClick={() => applyFilters(filters)}>
      <PackageSearch className="size-4" aria-hidden="true" />Rechercher
    </Button>
  </div>;

  return <div className="grid gap-4">
    <form onSubmit={e => { e.preventDefault(); applyFilters(filters); }} className="grid gap-3">
      <FilterBar activeCount={chips.length} onClear={() => resetFilters()} onApply={() => applyFilters(filters)}>
        {filterControls}
      </FilterBar>
      <FilterChips chips={chips} onClearAll={() => resetFilters()} />
    </form>

    <Dialog open={open != null} onOpenChange={(value) => { if (!value && !busy) setOpen(null); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        {open && <>
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-1.5 text-lg font-semibold">
              {open.objet.titre} <span className="font-mono text-sm font-normal text-muted-foreground">· {open.objet.reference}</span>
            </DialogTitle>
            <DialogDescription>
              {open.objet.type === "TROUVE" ? "Objet trouvé" : "Objet perdu"}
              {open.objet.categorie && " · " + objetCategories[open.objet.categorie]}
              {open.objet.lieu && " · " + open.objet.lieu}
            </DialogDescription>
          </DialogHeader>
          {open.mine ? <p className="m-0 text-sm">C’est votre annonce : gérez-la dans « Mes annonces ».</p>
            : open.maDemande && open.maDemande.statut !== "REFUSEE"
              ? <p className="m-0 text-sm">Votre demande est <strong>{demandeStatus[open.maDemande.statut].toLowerCase()}</strong> : suivez-la dans « Mes demandes ».</p>
              : open.objet.type === "TROUVE" ? (open.claiming
                ? <form className="grid gap-4" onSubmit={claim}>
                    <Field label="Décrivez votre objet : un détail que seul le propriétaire connaît (couleur de la coque, contenu, marque…)">
                      <Textarea required minLength={10} maxLength={1000} rows={3} value={open.proof}
                        onChange={e => setOpen({ ...open, proof: e.target.value })} />
                    </Field>
                    <p className="m-0 text-sm text-muted-foreground">Votre description reste privée : seuls les administrateurs la lisent.</p>
                    {dialogError && <ErrorState compact message={dialogError} />}
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" className="min-h-10" disabled={busy}>
                        {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Envoyer ma demande
                      </Button>
                      <Button type="button" variant="outline" className="min-h-10" disabled={busy} onClick={() => setOpen(null)}>Annuler</Button>
                    </div>
                  </form>
                : <div className="flex flex-wrap gap-2">
                    <Button className="min-h-10" onClick={() => setOpen({ ...open, claiming: true })}>C’est à moi</Button>
                    <Button type="button" variant="outline" className="min-h-10" onClick={() => setOpen(null)}>Fermer</Button>
                  </div>)
              : open.objet.statut === "OUVERT" && (open.finding
                ? <div className="grid gap-4">
                    <p className="m-0 text-sm">Déposez l’objet au bureau de l’administration. L’auteur de l’annonce sera prévenu par e-mail ;
                      vos coordonnées ne lui sont pas transmises.</p>
                    {dialogError && <ErrorState compact message={dialogError} />}
                    <div className="flex flex-wrap gap-2">
                      <Button className="min-h-10" disabled={busy} onClick={reportFound}>
                        {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Confirmer
                      </Button>
                      <Button type="button" variant="outline" className="min-h-10" disabled={busy} onClick={() => setOpen(null)}>Annuler</Button>
                    </div>
                  </div>
                : <div className="flex flex-wrap gap-2">
                    <Button className="min-h-10" onClick={() => setOpen({ ...open, finding: true })}>Je l’ai trouvé</Button>
                    <Button type="button" variant="outline" className="min-h-10" onClick={() => setOpen(null)}>Fermer</Button>
                  </div>)}
        </>}
      </DialogContent>
    </Dialog>

    {result === null ? <ListSkeleton rows={4} />
      : result.items.length === 0
        ? Object.values(applied).some(v => v !== "")
          ? <EmptyState icon={PackageSearch} title="Aucune annonce ne correspond à ces critères."
            action={<Button variant="outline" onClick={() => resetFilters()}>Effacer les filtres</Button>} />
          : <EmptyState icon={PackageSearch} title="Aucune annonce pour le moment"
            description="Publiez le premier objet perdu ou trouvé."
            action={<Button className="min-h-10" onClick={onDeclare}>Déclarer un objet</Button>} />
        : <>
          <p className="m-0 text-sm text-muted-foreground">{result.total} annonce{result.total > 1 ? "s" : ""}</p>
          <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 xl:grid-cols-3">
            {result.items.map(o => <ObjetCard key={o.id} o={o} token={token}>
              <div className="pt-1">
                <Button variant="outline" size="sm" className="min-h-10" onClick={() => openAd(o.id)}>
                  {open?.objet.id === o.id ? <X className="size-4" aria-hidden="true" /> : <PackageSearch className="size-4" aria-hidden="true" />}
                  {open?.objet.id === o.id ? "Fermer" : o.type === "TROUVE" ? "C’est à moi ?" : "Je l’ai trouvé ?"}
                </Button>
              </div>
            </ObjetCard>)}
          </ul>
          {result.pages > 1 && <Card className="rounded-lg shadow-sm">
            <Pagination page={page} pageCount={result.pages} total={result.total} onChange={setPage} className="border-t-0" />
          </Card>}
        </>}
  </div>;
}

function Declare({ token, fail, setError, onDone }) {
  const [form, setForm] = useState({ ...emptyForm, date: campusToday() });
  const [file, setFile] = useState(null);
  const fileInput = useRef(null);
  const [rooms, setRooms] = useState([]);
  const [busy, setBusy] = useState(false);
  const [matches, setMatches] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    api("/salles", { token, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setRooms(data); })
      .catch(() => {});
    return () => controller.abort();
  }, [token]);

  const found = form.type === "TROUVE";
  const papers = form.categorie === "PAPIERS";
  const text = found
    ? {
        titre: "Ex. : trousseau de clés avec porte-clés rouge",
        description: "Ex. : trousseau de clés trouvé sur une table près de la fenêtre.",
        detail: "Ex. : porte-clés bleu avec un autocollant, trois clés.",
        lieu: "Ex. : cafétéria, salle A-101",
      }
    : {
        titre: "Ex. : téléphone noir, trousseau de clés",
        description: "Ex. : téléphone noir, oublié sur une table près de la fenêtre.",
        detail: "Ex. : coque bleue avec un autocollant, fond d’écran avec un chat.",
        lieu: "Ex. : cafétéria, parking B",
      };

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const photoProblem = papers ? "" : photoError(file);
    if (photoProblem) { setError(photoProblem); toast.error(photoProblem); return; }
    setBusy(true);
    setError("");
    try {
      const created = await api("/objets", { method: "POST", token, body: {
        ...form, titre: form.titre.trim(), description: form.description.trim(), lieu: form.lieu.trim(),
        salleId: form.salleId ? Number(form.salleId) : null, detailCache: found ? form.detailCache.trim() : null,
      } });
      const ref = created.objet.reference;
      let photoNote = "";
      if (file && !papers) {
        try { await uploadPhoto(created.objet.id, file, token); }
        catch (err) { photoNote = " La photo n’a pas été ajoutée : " + err.message; }
      }
      toast.success((found
        ? "Annonce " + ref + " publiée. Déposez l’objet au bureau de l’administration en citant cette référence."
        : "Annonce " + ref + " publiée. Vous serez prévenu par e-mail si quelqu’un le trouve.") + photoNote);
      // SC-56 : un objet perdu ? On propose tout de suite les objets trouvés qui pourraient correspondre.
      setMatches(found ? null : await api("/objets/" + created.objet.id + "/correspondances", { token }));
      setForm({ ...emptyForm, date: campusToday() });
      setFile(null);
      event.target.reset();
      onDone();
    } catch (err) { fail(err); }
    finally { setBusy(false); }
  }

  return <div className="mx-auto grid w-full max-w-[720px] gap-5">
    {matches && <Card className="gap-4 rounded-xl p-5 shadow-sm">
      <h2 className="m-0 text-lg font-semibold">Est-ce un de ces objets trouvés ?</h2>
      {matches.length === 0 ? <p className="m-0 text-sm text-muted-foreground">Aucun objet trouvé ne correspond pour l’instant. Revenez consulter « Mes annonces » :
        la liste se met à jour à chaque nouvel objet déposé.</p>
        : <><p className="m-0 text-sm text-muted-foreground">Ouvrez l’onglet « Rechercher » et cliquez sur « C’est à moi ? » pour le réclamer.</p>
          <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 xl:grid-cols-3">
            {matches.map(o => <ObjetCard key={o.id} o={o} token={token} />)}</ul></>}
    </Card>}

    <Card className="gap-0 rounded-xl shadow-sm">
      <CardContent className="px-5 py-5">
        <form className="grid gap-4" onSubmit={submit} onChange={() => setError("")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type d’objet">
              <div role="group" aria-label="Type d’objet" className="grid grid-cols-2 gap-2">
                {Object.entries(objetTypes).map(([key, label]) => {
                  const active = form.type === key;
                  return <button key={key} type="button" aria-pressed={active}
                    onClick={() => setForm({ ...form, type: key })}
                    className={cn(
                      "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-input bg-background text-foreground hover:bg-muted",
                    )}>
                    {active && <Check className="size-4" aria-hidden="true" />}{label}
                  </button>;
                })}
              </div>
            </Field>
            <Field label="Catégorie">
              <SelectField required value={form.categorie} onChange={value => setForm({ ...form, categorie: value })}
                placeholder="Choisir une catégorie" options={Object.entries(objetCategories)} />
            </Field>
          </div>
          <Field label="Titre">
            <Input required maxLength={120} value={form.titre} className="h-10"
              placeholder={text.titre}
              onChange={e => setForm({ ...form, titre: e.target.value })} />
          </Field>
          <Field label="Description visible par tous">
            <Textarea required minLength={10} maxLength={1000} rows={3} value={form.description}
              placeholder={text.description}
              onChange={e => setForm({ ...form, description: e.target.value })} />
          </Field>
          {found && <Field label="Détail caché (jamais affiché)"
            hint="Un signe distinctif que seul le propriétaire connaît : il sert à vérifier les demandes. Ne le mettez pas dans la description.">
            <Textarea required maxLength={500} rows={2} value={form.detailCache}
              placeholder={text.detail}
              onChange={e => setForm({ ...form, detailCache: e.target.value })} />
          </Field>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Lieu">
              <Input required maxLength={120} value={form.lieu} className="h-10"
                placeholder={text.lieu}
                onChange={e => setForm({ ...form, lieu: e.target.value })} />
            </Field>
            <Field label="Salle (facultatif)">
              <SelectField value={form.salleId} onChange={value => setForm({ ...form, salleId: value })}
                placeholder="Hors salle"
                options={rooms.map(r => [r.id, r.nom + (r.batiment ? " · " + r.batiment : "")])} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={found ? "Trouvé le" : "Perdu le"}>
              <DateField value={form.date} max={campusToday()} ariaLabel={found ? "Trouvé le" : "Perdu le"}
                onChange={value => setForm({ ...form, date: value })} />
            </Field>
            {papers ? <p className="m-0 self-end text-sm text-muted-foreground">Pas de photo pour les cartes et papiers : elle exposerait l’identité du propriétaire.</p>
              : <Field label="Photo (facultatif, 2 Mo max)">
                <div className="flex flex-wrap items-center gap-2">
                  <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
                    onChange={e => setFile(e.target.files[0] || null)} />
                  <Button type="button" variant="outline" className="min-h-10" onClick={() => fileInput.current?.click()}>
                    <ImagePlus className="size-4" aria-hidden="true" />Choisir une photo
                  </Button>
                  <span className="min-w-0 truncate text-sm text-muted-foreground">{file ? file.name : "Aucune photo choisie"}</span>
                </div>
              </Field>}
          </div>
          <div>
            <Button type="submit" className="min-h-10" disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
              {busy ? "Publication…" : "Publier l’annonce"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  </div>;
}

function Mine({ token, fail, setError, revision, onChange }) {
  const [items, setItems] = useState(null);
  const [matches, setMatches] = useState({});
  const [busy, setBusy] = useState(false);
  const [photoVersion, setPhotoVersion] = useState(0);
  const [confirm, setConfirm] = useState(null); // { kind: "photo" | "retrait", row }

  useEffect(() => {
    const controller = new AbortController();
    api("/objets/mes-annonces", { token, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setItems(data); })
      .catch(err => { if (!controller.signal.aborted) fail(err); });
    return () => controller.abort();
  }, [token, revision]); // eslint-disable-line react-hooks/exhaustive-deps

  async function run(action, message) {
    setBusy(true);
    setError("");
    try { await action(); toast.success(message); setConfirm(null); setPhotoVersion(n => n + 1); onChange(); }
    catch (err) { fail(err); }
    finally { setBusy(false); }
  }

  async function toggleMatches(id) {
    if (matches[id]) { setMatches(m => ({ ...m, [id]: undefined })); return; }
    try { const list = await api("/objets/" + id + "/correspondances", { token }); setMatches(m => ({ ...m, [id]: list })); }
    catch (err) { fail(err); }
  }

  function confirmAction() {
    const { kind, row: o } = confirm;
    if (kind === "photo") {
      run(() => api("/objets/" + o.id + "/photo", { method: "DELETE", token }), "Photo retirée.");
    } else {
      run(() => api("/objets/" + o.id + "/retrait", { method: "POST", token }), "Annonce " + o.reference + " retirée.");
    }
  }

  if (items === null) return <ListSkeleton rows={3} />;
  if (items.length === 0) return <EmptyState icon={Megaphone} title="Vous n’avez publié aucune annonce."
    description="Déclarez un objet perdu ou trouvé depuis l’onglet « Déclarer un objet »." />;
  return <div className="grid gap-4">
    <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 xl:grid-cols-3">
      {items.map(({ objet: o, detailCache }) => <ObjetCard key={o.id + ":" + photoVersion} o={o} token={token}>
        {detailCache && <p className="m-0 text-sm"><strong>Détail caché : </strong>{detailCache}</p>}
        {o.type === "TROUVE" && o.statut === "OUVERT" &&
          <p className="m-0 text-sm text-muted-foreground">À déposer au bureau de l’administration avec la référence {o.reference}.</p>}
        {o.statut === "OUVERT" && <div className="flex flex-wrap gap-2">
          {o.categorie !== "PAPIERS" && <>
            <input id={"photo-" + o.id} type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e => {
              const file = e.target.files[0];
              e.target.value = "";
              const problem = photoError(file);
              if (problem) { setError(problem); toast.error(problem); return; }
              if (file) run(() => uploadPhoto(o.id, file, token), "Photo enregistrée.");
            }} />
            <Button variant="outline" size="sm" className="min-h-10" disabled={busy} asChild>
              <label htmlFor={"photo-" + o.id} className="cursor-pointer">
                <ImagePlus className="size-4" aria-hidden="true" />{o.photo ? "Changer la photo" : "Ajouter une photo"}
              </label>
            </Button>
          </>}
          {o.photo && <Button variant="outline" size="sm" className="min-h-10" disabled={busy}
            onClick={() => setConfirm({ kind: "photo", row: o })}>
            <ImageMinus className="size-4" aria-hidden="true" />Retirer la photo</Button>}
          <Button variant="outline" size="sm" className="min-h-10" disabled={busy}
            onClick={() => setConfirm({ kind: "retrait", row: o })}>
            <Trash2 className="size-4" aria-hidden="true" />
            {o.type === "PERDU" ? "Je l’ai retrouvé : retirer" : "Retirer l’annonce"}</Button>
        </div>}
        {o.type === "PERDU" && o.statut === "OUVERT" && <div className="grid gap-2">
          <Button variant="ghost" size="sm" className="min-h-11 justify-start px-2 sm:min-h-9" onClick={() => toggleMatches(o.id)}>
            {matches[o.id] ? "Masquer les correspondances" : "Voir les objets trouvés qui pourraient correspondre"}
          </Button>
          {matches[o.id] && (matches[o.id].length === 0
            ? <p className="m-0 text-sm text-muted-foreground">Aucune correspondance pour l’instant.</p>
            : <ul className="m-0 grid list-none gap-1.5 rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
              {matches[o.id].map(m => <li key={m.id}>
                {m.reference} · {m.titre} · {m.lieu} · trouvé le {dayLabel(m.date)}</li>)}</ul>)}
        </div>}
      </ObjetCard>)}
    </ul>
    <ConfirmDialog
      open={confirm != null}
      onOpenChange={(open) => { if (!open && !busy) setConfirm(null); }}
      title={confirm?.kind === "photo" ? "Retirer la photo ?" : confirm?.row?.type === "PERDU" ? "Retirer l’annonce ?" : "Retirer l’annonce ?"}
      description={confirm?.kind === "photo"
        ? "La photo de cette annonce sera supprimée."
        : confirm?.row?.type === "PERDU"
          ? "Vous avez retrouvé cet objet : l’annonce sera retirée."
          : "L’annonce sera retirée des objets trouvés."}
      confirmLabel={confirm?.kind === "photo" ? "Retirer la photo" : "Retirer l’annonce"}
      cancelLabel="Conserver"
      variant="destructive"
      busy={busy}
      onConfirm={confirmAction}
    >
      {confirm?.row && <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
        <span className="font-medium">{confirm.row.titre}</span>
        <span className="block font-mono text-xs text-muted-foreground">{confirm.row.reference}</span>
      </div>}
    </ConfirmDialog>
  </div>;
}

function Claims({ token, fail, revision }) {
  const [items, setItems] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    api("/objets/mes-demandes", { token, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setItems(data); })
      .catch(err => { if (!controller.signal.aborted) fail(err); });
    return () => controller.abort();
  }, [token, revision]); // eslint-disable-line react-hooks/exhaustive-deps

  if (items === null) return <ListSkeleton rows={3} />;
  if (items.length === 0) return <EmptyState icon={PackageSearch}
    title="Aucune demande de restitution."
    description="Repérez votre objet dans « Rechercher » puis cliquez sur « C’est à moi ? »." />;
  return <ul className="m-0 grid list-none gap-3 p-0">
    {items.map(d => <li className="rounded-xl border bg-card p-4 shadow-sm" key={d.id}>
      <p className="m-0 text-xs font-medium tracking-wider text-muted-foreground uppercase">{d.reference} · {campusDateTime(d.dateDemande)}</p>
      <h2 className="m-0 mt-1 text-base font-semibold">{d.titre}</h2>
      <div className="mt-2">
        <StatusBadge value={d.statut === "REFUSEE" ? "REFUSEE" : d.statut === "ACCEPTEE" ? "CONFIRMEE" : "EN_ATTENTE"}
          label={d.objetStatut === "RESTITUE" && d.statut === "ACCEPTEE" ? "Objet remis" : demandeStatus[d.statut]} />
      </div>
      {d.statut === "ACCEPTEE" && (d.objetStatut === "RESTITUE"
        ? <p className="m-0 mt-2 text-sm">Objet remis. Bonne journée !</p>
        : <p className="m-0 mt-2 text-sm">Présentez-vous au bureau de l’administration avec votre carte et la référence {d.reference}.</p>)}
      {d.motif && <p className="m-0 mt-2 text-sm"><strong>Motif : </strong>{d.motif}</p>}
      <p className="m-0 mt-2 text-sm text-muted-foreground">Votre description : {d.preuve}</p>
    </li>)}
  </ul>;
}
