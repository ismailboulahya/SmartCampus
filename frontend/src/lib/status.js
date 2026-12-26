/**
 * Carte unique des statuts SmartCampus (FRONTEND.md §3.1).
 * Chaque valeur vient de reservationStatus.js, incidentLabels.js, lostLabels.js
 * et des classes .status de style.css : réservations, comptes, incidents,
 * priorités, objets et demandes de restitution.
 *
 * Chaque ton fournit : pastille (dot), texte, barre gauche 4px et pastille teintée,
 * en clair et en sombre via les tokens CSS (index.css).
 */
const tones = {
  success: {
    badge: "bg-status-success-bg text-status-success-fg border-status-success-bar/30",
    dot: "bg-status-success-bar",
    bar: "border-l-status-success-bar",
    text: "text-status-success-fg",
  },
  warning: {
    badge: "bg-status-warning-bg text-status-warning-fg border-status-warning-bar/30",
    dot: "bg-status-warning-bar",
    bar: "border-l-status-warning-bar",
    text: "text-status-warning-fg",
  },
  info: {
    badge: "bg-status-info-bg text-status-info-fg border-status-info-bar/30",
    dot: "bg-status-info-bar",
    bar: "border-l-status-info-bar",
    text: "text-status-info-fg",
  },
  danger: {
    badge: "bg-status-danger-bg text-status-danger-fg border-status-danger-bar/30",
    dot: "bg-status-danger-bar",
    bar: "border-l-status-danger-bar",
    text: "text-status-danger-fg",
  },
  orange: {
    badge: "bg-status-orange-bg text-status-orange-fg border-status-orange-bar/30",
    dot: "bg-status-orange-bar",
    bar: "border-l-status-orange-bar",
    text: "text-status-orange-fg",
  },
  neutral: {
    badge: "bg-status-neutral-bg text-status-neutral-fg border-status-neutral-bar/30",
    dot: "bg-status-neutral-bar",
    bar: "border-l-status-neutral-bar",
    text: "text-status-neutral-fg",
  },
};

const toneByStatus = {
  // Réservations
  CONFIRMEE: "success",
  EN_ATTENTE: "warning",
  REFUSEE: "danger",
  ANNULEE: "neutral",
  REMPLACEE: "neutral",
  LIBEREE: "neutral",
  // Comptes
  ACTIF: "success",
  REFUSE: "danger",
  BLOQUE: "danger",
  // Incidents
  SIGNALE: "warning",
  EN_COURS: "info",
  RESOLU: "success",
  REJETE: "danger",
  // Priorités d'incident
  FAIBLE: "neutral",
  MOYEN: "warning",
  ELEVE: "orange",
  CRITIQUE: "danger",
  // Objets perdus et trouvés
  OUVERT: "success",
  EN_VERIFICATION: "warning",
  RESTITUE: "success",
  CLOTURE: "neutral",
  PERDU: "danger",
  TROUVE: "success",
  ACCEPTEE: "success",
};

const labelByStatus = {
  // Réservations
  CONFIRMEE: "Confirmée",
  EN_ATTENTE: "En attente",
  REFUSEE: "Refusée",
  ANNULEE: "Annulée",
  REMPLACEE: "Remplacée",
  LIBEREE: "Libérée",
  // Comptes
  ACTIF: "Actif",
  REFUSE: "Refusé",
  BLOQUE: "Bloqué",
  // Incidents
  SIGNALE: "Signalé",
  EN_COURS: "En cours",
  RESOLU: "Résolu",
  REJETE: "Rejeté",
  // Priorités
  FAIBLE: "Faible",
  MOYEN: "Moyen",
  ELEVE: "Élevé",
  CRITIQUE: "Critique",
  // Objets
  OUVERT: "Ouvert",
  EN_VERIFICATION: "En vérification",
  RESTITUE: "Restitué",
  CLOTURE: "Clôturé",
  PERDU: "Perdu",
  TROUVE: "Trouvé",
  ACCEPTEE: "Acceptée",
};

export function statusTone(status) {
  return tones[toneByStatus[status] || "neutral"];
}

export function statusLabel(status) {
  return labelByStatus[status] || status;
}

export { tones as statusTones };
