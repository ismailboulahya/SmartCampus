import { useEffect, useState } from "react";
import { ChevronDown, LogOut, Moon, Shield, Sun, UserCog } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getTheme, toggleTheme } from "@/lib/theme";
import { fullName as formatFullName } from "@/lib/name";

const roles = {
  STUDENT: "Étudiant",
  TEACHER: "Enseignant",
  ADMIN: "Administrateur",
  SUPERADMIN: "Super administrateur",
  TECHNICIAN: "Technicien",
};

function initials(me) {
  const letters = [me.firstName, me.lastName].filter(Boolean).map((part) => part[0]);
  if (letters.length) return letters.join("").toUpperCase();
  return (me.email || "?").slice(0, 2).toUpperCase();
}

/** Panneau de compte du header : profil, thème, gestion des comptes, déconnexion. */
export default function AccountPanel({ me, openAdmin, onLogout }) {
  const [theme, setTheme] = useState(getTheme);
  useEffect(() => {
    setTheme(getTheme());
  }, []);
  const fullName = formatFullName(me.firstName, me.lastName);
  const academic = me.studentProfile || me.teacherProfile;
  const dark = theme === "dark";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="min-h-[44px] min-w-[44px] gap-2 rounded-full px-2 text-muted-foreground hover:text-foreground"
          aria-label="Mon compte"
        >
          <Avatar className="size-7">
            <AvatarFallback className="bg-brand-600/15 text-xs font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              {initials(me)}
            </AvatarFallback>
          </Avatar>
          <span className="hidden max-w-40 truncate text-sm font-medium lg:inline">
            {fullName || me.email}
          </span>
          <ChevronDown className="hidden size-3.5 text-muted-foreground lg:inline" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 p-0">
        <div className="flex items-center gap-3 p-4">
          <Avatar className="size-12">
            <AvatarFallback className="bg-brand-600 text-lg font-bold text-white">
              {initials(me)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="m-0 truncate text-base font-semibold text-foreground">{fullName || me.email}</p>
            <p className="m-0 truncate text-xs text-muted-foreground">{me.email}</p>
          </div>
        </div>
        <div className="px-4 pb-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/25 bg-brand-500/10 px-3 py-1 text-xs font-medium text-brand-700 dark:text-brand-300">
            <Shield className="size-3" aria-hidden="true" />
            {roles[me.role] || me.role}
          </span>
        </div>
        <dl className="m-0 grid gap-2 px-4 pb-3 text-xs">
          <div className="rounded-lg border bg-muted/50 px-3 py-2">
            <dt className="font-medium tracking-wider text-muted-foreground uppercase">
              Adresse institutionnelle
            </dt>
            <dd className="mt-0.5 mb-0 text-sm break-all text-foreground">{me.email}</dd>
          </div>
          {academic && (
            <>
              <div className="rounded-lg border bg-muted/50 px-3 py-2">
                <dt className="font-medium tracking-wider text-muted-foreground uppercase">
                  {me.studentProfile ? "Filière" : "Département"}
                </dt>
                <dd className="mt-0.5 mb-0 text-sm text-foreground">
                  {academic.filiere || academic.departement}
                </dd>
              </div>
              <div className="rounded-lg border bg-muted/50 px-3 py-2">
                <dt className="font-medium tracking-wider text-muted-foreground uppercase">
                  {me.studentProfile ? "CNE" : "Matricule"}
                </dt>
                <dd className="mt-0.5 mb-0 text-sm text-foreground">
                  {academic.cne || academic.matricule}
                </dd>
              </div>
            </>
          )}
        </dl>
        <DropdownMenuSeparator className="my-0" />
        <div className="p-1.5">
          {openAdmin && (
            <DropdownMenuItem onSelect={openAdmin} className="min-h-11 px-2 py-2 text-sm">
              <UserCog className="size-4" aria-hidden="true" />
              Gérer les comptes
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onSelect={(event) => {
              event.preventDefault();
              setTheme(toggleTheme());
            }}
            className="min-h-11 px-2 py-2 text-sm"
          >
            {dark ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
            {dark ? "Passer en thème clair" : "Passer en thème sombre"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onSelect={onLogout}
            className="min-h-11 px-2 py-2 text-sm text-red-600 focus:text-red-600 dark:text-red-400"
          >
            <LogOut className="size-4" aria-hidden="true" />
            Se déconnecter
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
