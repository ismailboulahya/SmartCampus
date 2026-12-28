import { useState } from "react";
import { api } from "./api";
import { equipment } from "./roomEquipment";
import BuildingSelect from "./BuildingSelect";

export default function RoomEditor({ mode, room, token, cancel, done, endSession }) {
  const deleting = mode === "delete";
  const creating = mode === "create";
  const previousName = room?.nom.match(/^([A-G])?-?(\d+)$/i);
  const initialBuilding = room?.batiment?.trim().toUpperCase() || previousName?.[1]?.toUpperCase();
  const [building, setBuilding] = useState(/^[A-G]$/.test(initialBuilding) ? initialBuilding : "");
  const [number, setNumber] = useState(previousName?.[2] ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const pmr = form.get("accessiblePmr");
    const body = deleting ? undefined : {
      nom: `${building}-${number}`, batiment: building,
      capacite: Number(form.get("capacite")), equipements: form.getAll("equipements"),
      accessiblePmr: pmr === "" ? null : pmr === "true",
      validationRequise: form.get("validationRequise") === "true",
    };
    setBusy(true);
    setError("");
    try {
      const saved = await api(creating ? "/salles" : "/salles/" + room.id, {
        token, method: deleting ? "DELETE" : creating ? "POST" : "PUT", body,
      });
      done(saved);
    } catch (err) {
      if (err.status === 401) endSession("Votre session a expiré. Reconnectez-vous.");
      else setError(err.message);
    } finally { setBusy(false); }
  }
  return (
    <section className="card room-editor">
      <h1>{deleting ? "Supprimer une salle" : creating ? "Ajouter une salle" : "Modifier la salle"}</h1>
      <form onSubmit={submit}>
        {deleting ? <p>Confirmer la suppression de <strong>{room.nom}</strong> ({room.batiment || "bâtiment à renseigner"}) ?</p> : <>
          <div className="pair">
            <BuildingSelect required value={building} onChange={setBuilding} />
            <label>Nom de la salle
              <span className="room-name">
                {building && <span className="room-prefix">{building}-</span>}
                <input name="numero" required inputMode="numeric" pattern="[0-9]+" maxLength={98}
                  disabled={!building} placeholder={building ? "Numéro" : "Choisir le bâtiment d’abord"}
                  value={number} onChange={e => {
                    if (/^[0-9]*$/.test(e.target.value)) setNumber(e.target.value);
                  }} />
              </span>
            </label>
          </div>
          {room && room.nom !== `${building}-${number}` && (
            <small>Nom actuel : {room.nom}. Le nouveau nom sera appliqué à l’enregistrement.</small>
          )}
          <div className="pair">
            <label>Capacité<input required type="number" min="1" max="2147483647" step="1" name="capacite" defaultValue={room?.capacite} /></label>
            <label>Accessibilité PMR<select name="accessiblePmr" defaultValue={String(room?.accessiblePmr ?? "")}>
              <option value="">À renseigner</option><option value="true">Accessible</option><option value="false">Non accessible</option>
            </select></label>
          </div>
          <label>Réservations
            <select name="validationRequise" defaultValue={String(room?.validationRequise ?? false)}>
              <option value="false">Confirmation immédiate (règles automatiques)</option>
              <option value="true">Soumises à validation administrative (amphithéâtre, laboratoire…)</option>
            </select></label>
          <fieldset><legend>Équipements</legend>
            <div className="room-equipment">{Object.entries(equipment).map(([key, label]) =>
              <label key={key}><input type="checkbox" name="equipements" value={key}
                defaultChecked={room?.equipements?.includes(key)} /> {label}</label>)}</div>
          </fieldset>
        </>}
        {error && <p className="notice error" role="alert">{error}</p>}
        <div className="action-group"><button type="submit" className="primary" disabled={busy}>
          {deleting ? "Confirmer la suppression" : "Enregistrer"}</button>
          <button type="button" className="secondary" disabled={busy} onClick={cancel}>Annuler</button></div>
      </form>
    </section>
  );
}
