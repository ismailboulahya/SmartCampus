import { Home, Building2, CalendarCheck, FileWarning, PackageSearch, ClipboardCheck, Users, Wrench } from "lucide-react";

/** Menu étudiant / enseignant — dérivé des anciennes userPages. */
export const userNav = [
  { label: "Accueil", path: "/accueil", icon: Home },
  { label: "Salles", path: "/salles", icon: Building2 },
  { label: "Mes réservations", path: "/mes-reservations", icon: CalendarCheck },
  { label: "Signalements", path: "/signalements", icon: FileWarning },
  { label: "Objets perdus", path: "/objets", icon: PackageSearch },
];

/** Menu administrateur / super administrateur — dérivé des anciennes adminPages. */
export const adminNav = [
  { label: "Accueil", path: "/accueil", icon: Home },
  { label: "Salles", path: "/salles", icon: Building2 },
  { label: "Réservations", path: "/admin/reservations", icon: CalendarCheck },
  { label: "Incidents", path: "/admin/incidents", icon: Wrench },
  { label: "Objets", path: "/admin/objets", icon: PackageSearch },
  { label: "Inscriptions", path: "/admin/inscriptions", icon: ClipboardCheck },
  { label: "Comptes", path: "/admin/comptes", icon: Users },
];

/** Menu technicien (SC-50) — dérivé des anciennes technicianPages. */
export const technicianNav = [
  { label: "Accueil", path: "/accueil", icon: Home },
  { label: "Mes interventions", path: "/interventions", icon: Wrench },
  { label: "Salles", path: "/salles", icon: Building2 },
];

export function isAdminRole(role) {
  return role === "ADMIN" || role === "SUPERADMIN";
}

export function navFor(role) {
  if (isAdminRole(role)) return adminNav;
  if (role === "TECHNICIAN") return technicianNav;
  return userNav;
}

export function pagesFor(role) {
  return Object.fromEntries(navFor(role).map((item) => [item.path, item.label]));
}

export function isPrivatePath(path) {
  return (
    path === "/admin" ||
    [...userNav, ...adminNav, ...technicianNav].some((item) => item.path === path)
  );
}
