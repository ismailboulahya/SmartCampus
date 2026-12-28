// Créneaux de réservation : 08:00–12:00 et 14:00–18:00, par pas de 30 minutes.

function toMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function fromMinutes(total) {
  return String(Math.floor(total / 60)).padStart(2, "0") + ":" + String(total % 60).padStart(2, "0");
}

function range(from, to) {
  const times = [];
  for (let total = toMinutes(from); total <= toMinutes(to); total += 30) times.push(fromMinutes(total));
  return times;
}

/** Heures de début possibles (la fin doit rester dans le même créneau). */
export const startTimes = [...range("08:00", "11:30"), ...range("14:00", "17:30")];

/** Heures de fin possibles pour une heure de début donnée (toujours après le début). */
export function endTimes(start) {
  if (!start) return [];
  const minutes = toMinutes(start);
  if (minutes >= toMinutes("08:00") && minutes < toMinutes("12:00")) return range(start, "12:00").slice(1);
  if (minutes >= toMinutes("14:00") && minutes < toMinutes("18:00")) return range(start, "18:00").slice(1);
  return [];
}
