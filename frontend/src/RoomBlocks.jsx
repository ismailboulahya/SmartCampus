import { useEffect, useState } from "react";
import { api } from "./api";
import RoomPeriod from "./RoomPeriod";
import { toast } from "sonner";
import { CalendarX2, Loader2, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Field } from "@/components/FormField";
import ConfirmDialog from "@/components/ConfirmDialog";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";

const emptyPeriod = { debut: "", fin: "" };

function formatDate(value) {
  const [date, time] = value.split("T");
  return date.split("-").reverse().join("/") + " à " + time.slice(0, 5);
}

export default function RoomBlocks({ roomId, token, endSession, onChange }) {
  const path = "/admin/salles/" + roomId + "/blocages";
  const [blocks, setBlocks] = useState(null);
  const [revision, setRevision] = useState(0);
  const [period, setPeriod] = useState(emptyPeriod);
  const [motif, setMotif] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmId, setConfirmId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setBlocks(null);
    setError("");
    api(path, { token, signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setBlocks(data); })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
        else setError(err.message);
      });
    return () => controller.abort();
  }, [path, token, revision, endSession]);

  function retry() {
    setError("");
    setRevision((n) => n + 1);
  }

  async function save(id) {
    setBusy(true);
    setError("");
    try {
      if (id != null) {
        await api(path + "/" + id, { token, method: "DELETE" });
        setConfirmId(null);
        toast.success("Blocage levé.");
      } else {
        await api(path, { token, method: "POST", body: { ...period, motif: motif.trim() } });
        setEditing(false);
        setPeriod(emptyPeriod);
        setMotif("");
        toast.success("Créneau bloqué.");
      }
      setRevision((n) => n + 1);
      onChange();
    } catch (err) {
      if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
      else { setError(err.message); toast.error(err.message); }
    } finally { setBusy(false); }
  }

  return (
    <Card className="gap-4 rounded-lg p-5 shadow-sm" aria-label="Blocages de la salle">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="m-0 flex items-center gap-2 text-base font-semibold">
          <CalendarX2 className="size-4 text-muted-foreground" aria-hidden="true" />
          Blocages en cours et à venir
        </h3>
        {!editing && <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => setEditing(true)}>
          <Plus className="size-4" aria-hidden="true" />Bloquer un créneau
        </Button>}
      </div>

      {error && blocks === null && <ErrorState message={error} onRetry={retry} />}
      {error && blocks !== null && <ErrorState message={error} compact />}

      {blocks === null && !error && <div className="grid gap-2" role="status" aria-label="Chargement en cours">
        {Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}
      </div>}
      {blocks?.length === 0 && <EmptyState compact icon={CalendarX2} title="Aucun blocage en cours ou prévu." />}
      {blocks?.length > 0 && <ul className="m-0 grid list-none gap-2 p-0">
        {blocks.map((block) => (
          <li key={block.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-l-4 border-l-status-danger-bar bg-card px-4 py-3">
            <div className="min-w-0 text-sm">
              <strong className="block font-semibold">{block.motif}</strong>
              <span className="text-muted-foreground">{block.fin ? <>Du {formatDate(block.debut)} au {formatDate(block.fin)}</>
                : <>Depuis le {formatDate(block.debut)}, jusqu’à réparation</>}</span>
            </div>
            <Button type="button" variant="outline" size="sm" className="h-9" disabled={busy} onClick={() => setConfirmId(block.id)}>
              Lever le blocage
            </Button>
          </li>
        ))}
      </ul>}

      {editing && <form className="grid gap-4 rounded-lg border bg-muted/30 p-4"
        onSubmit={(e) => { e.preventDefault(); save(null); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <RoomPeriod required value={period} onChange={setPeriod} />
          <Field label="Motif du blocage" className="sm:col-span-2">
            <Input required maxLength={300} value={motif} className="h-10 bg-background" onChange={(e) => setMotif(e.target.value)} />
          </Field>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            Enregistrer le blocage
          </Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => setEditing(false)}>Annuler</Button>
        </div>
      </form>}

      <ConfirmDialog
        open={confirmId != null}
        onOpenChange={(open) => { if (!open && !busy) setConfirmId(null); }}
        title="Lever le blocage ?"
        description="Le créneau redeviendra réservable immédiatement."
        confirmLabel="Confirmer la levée"
        variant="destructive"
        busy={busy}
        onConfirm={() => save(confirmId)}
      >
        {error && <ErrorState compact message={error} />}
      </ConfirmDialog>
    </Card>
  );
}
