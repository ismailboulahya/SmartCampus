import { useEffect, useState } from "react";

/** Photo d'une annonce : chargée avec le jeton de session (une balise img seule ne peut pas l'envoyer). */
export default function ObjetPhoto({ id, token, alt, version }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = null;
    fetch("/api/objets/" + id + "/photo", { headers: { Authorization: "Bearer " + token }, signal: controller.signal })
      .then(r => (r.ok ? r.blob() : null))
      .then(blob => {
        if (blob && !controller.signal.aborted) { objectUrl = URL.createObjectURL(blob); setUrl(objectUrl); }
      })
      .catch(() => {});
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [id, token, version]);
  return url
    ? <img className="aspect-[4/3] w-full rounded-lg border bg-muted object-cover" src={url} alt={alt} />
    : <div className="aspect-[4/3] w-full animate-pulse rounded-lg border bg-muted" aria-hidden="true" />;
}
