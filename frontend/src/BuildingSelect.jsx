import { useEffect, useState } from "react";
import { api } from "./api";
import { SelectField } from "@/components/FormField";

// Liste chargée une seule fois depuis le serveur, puis partagée par tous les formulaires.
let cached = null;
let inflight = null;

function loadBuildings(token) {
  if (cached) return Promise.resolve(cached);
  if (!inflight) {
    inflight = api("/salles/batiments", { token })
      .then((list) => {
        cached = list;
        return list;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

/** Bâtiments du campus fournis par le serveur (GET /api/salles/batiments). */
export function useBuildings(token) {
  const [buildings, setBuildings] = useState(cached || []);
  useEffect(() => {
    if (cached) return;
    let active = true;
    loadBuildings(token)
      .then((list) => {
        if (active) setBuildings(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);
  return buildings;
}

/** Liste déroulante des bâtiments : un bâtiment ne peut pas être saisi librement. */
export default function BuildingSelect({
  token,
  value,
  onChange,
  placeholder = "Choisir un bâtiment",
  name = "batiment",
  disabled = false,
}) {
  const buildings = useBuildings(token);
  return (
    <SelectField
      name={name}
      value={value}
      onChange={onChange}
      disabled={disabled}
      placeholder={placeholder}
      options={buildings.map((building) => [building, building])}
    />
  );
}
