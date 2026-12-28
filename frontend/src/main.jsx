import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { finishMicrosoft, isMicrosoftCallback } from "./Microsoft";
import Registration from "./Registration";
import Login from "./SessionPage";
import Dashboard from "./Admin";
import RoomCatalog from "./RoomCatalog";
import MyReservations from "./MyReservations";
import MyIncidents from "./MyIncidents";
import LostFound from "./LostFound";
import TechnicianInterventions from "./TechnicianInterventions";
import Home from "./Home";
import ForgotPassword from "./ForgotPassword";
import AppShell from "@/components/layout/AppShell";
import MicrosoftGate from "@/components/auth/MicrosoftGate";
import NavigationProgress from "@/components/NavigationProgress";
import { Toaster } from "@/components/ui/sonner";
import { isAdminRole, isPrivatePath, pagesFor } from "@/lib/navigation";
import "@fontsource-variable/inter";
import "./index.css";

function readConfirmationToken() {
  const token = window.location.hash.slice(1);
  if (token) history.replaceState(null, "", location.pathname + location.search);
  return token;
}

// Menu de chaque profil : adresse de la page → libellé (dans l'ordre d'affichage).
const adminTabs = {
  "/admin/inscriptions": "review", "/admin/comptes": "users", "/admin/reservations": "reservations",
  "/admin/incidents": "incidents", "/admin/objets": "objets",
};
const adminTabPaths = Object.fromEntries(Object.entries(adminTabs).map(([href, tab]) => [tab, href]));

// La session survit à un rafraîchissement mais pas à la fermeture de l'onglet (sessionStorage).
const SESSION_KEY = "smartcampus.session";
function readStoredSession() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    return stored?.token && stored?.me ? stored : null;
  } catch {
    return null;
  }
}
function storeSession(value) {
  try {
    if (value) sessionStorage.setItem(SESSION_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Stockage indisponible (navigation privée…) : la session reste en mémoire.
  }
}

function App() {
  const [path, setPath] = useState(() => (isMicrosoftCallback() ? "/connexion" : location.pathname));
  const [session, setSession] = useState(readStoredSession);
  const [message, setMessage] = useState("");
  const [emailToken, setEmailToken] = useState(readConfirmationToken);
  // Retour de Microsoft (Entra) : le code est échangé contre le résultat du parcours.
  const [microsoft, setMicrosoft] = useState(() => (isMicrosoftCallback() ? { loading: true } : null));
  const [registrationProof, setRegistrationProof] = useState(null);
  const [pending, setPending] = useState({ reservations: 0, inscriptions: 0, incidents: 0, objets: 0 });
  const role = session?.me.role;
  const canManage = isAdminRole(role);
  const pages = session ? pagesFor(role) : {};
  const passwordReset = !session && path === "/mot-de-passe";
  const registration = !session && !isPrivatePath(path) && !["/connexion", "/mot-de-passe"].includes(path);

  const go = useCallback((next, replace = false) => {
    if (location.pathname !== next) {
      history[replace ? "replaceState" : "pushState"](null, "", next);
    }
    setPath(next);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const onBack = () => setPath(location.pathname);
    const onLink = () => setEmailToken(readConfirmationToken());
    window.addEventListener("popstate", onBack);
    window.addEventListener("hashchange", onLink);
    return () => {
      window.removeEventListener("popstate", onBack);
      window.removeEventListener("hashchange", onLink);
    };
  }, []);

  useEffect(() => storeSession(session), [session]);

  useEffect(() => {
    if (!isMicrosoftCallback()) return undefined;
    let active = true;
    finishMicrosoft()
      .then((result) => {
        if (active) setMicrosoft({ result });
      })
      .catch((err) => {
        if (active) {
          setMicrosoft({
            error: err instanceof TypeError ? "Connexion indisponible. Réessayez." : err.message,
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const endSession = useCallback((reason = "") => {
    setSession(null);
    setMessage(reason);
    go("/connexion", true);
  }, [go]);

  // Une session restaurée est revérifiée auprès du serveur (compte bloqué, jeton expiré…).
  const token = session?.token;
  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    api("/me", { token, signal: controller.signal })
      .then(me => setSession(current => current && current.token === token ? { ...current, me } : current))
      .catch(err => {
        if (!controller.signal.aborted && (err.status === 401 || err.status === 403)) {
          endSession("Votre session a expiré. Reconnectez-vous.");
        }
      });
    return () => controller.abort();
  }, [token, endSession]);

  // Chaque profil n'accède qu'à ses pages ; les autres adresses ramènent à l'accueil.
  useEffect(() => {
    if (session) {
      if (!(path in pages)) {
        go(path === "/admin" && canManage ? "/admin/inscriptions" : "/accueil", true);
        return;
      }
      document.title = pages[path] + " · SmartCampus";
    } else {
      document.title = (passwordReset ? "Mot de passe" : registration ? "Inscription" : "Connexion") + " · SmartCampus";
    }
  }, [canManage, go, pages, passwordReset, path, registration, session]);

  // Pastilles du menu administrateur : ce qui attend une décision.
  useEffect(() => {
    if (!canManage || !token) return undefined;
    const controller = new AbortController();
    const load = () => Promise.all([
      api("/admin/reservations?statut=EN_ATTENTE", { token, signal: controller.signal }),
      api("/admin/inscriptions", { token, signal: controller.signal }),
      api("/admin/incidents", { token, signal: controller.signal }),
      api("/admin/objets/demandes?statut=EN_ATTENTE", { token, signal: controller.signal }),
    ]).then(([requests, registrations, incidents, claims]) => {
      // SC-53 : incidents ouverts encore sans technicien.
      if (!controller.signal.aborted) setPending({ reservations: requests.length, inscriptions: registrations.length,
        incidents: incidents.filter(i => !i.technicien).length, objets: claims.length });
    }).catch(() => {});
    load();
    const timer = setInterval(load, 60_000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [canManage, token, path]);

  function enter(value) {
    setSession(value);
    setMessage("");
    setMicrosoft(null);
    setRegistrationProof(null);
    go(path in pagesFor(value.me.role) ? path : "/accueil", true);
  }

  // Retour Microsoft pour un compte inexistant : on complète le profil, preuve à l’appui.
  function startMicrosoftRegistration(result) {
    setRegistrationProof({ email: result.email, proof: result.proof });
    setMicrosoft(null);
    go("/inscription", true);
  }

  function logout() {
    const current = session.token;
    endSession();
    api("/logout", { method: "POST", token: current }).catch(() => {});
  }

  function follow(event, href) {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(href);
  }

  const badges = { "/admin/reservations": pending.reservations, "/admin/inscriptions": pending.inscriptions,
    "/admin/incidents": pending.incidents, "/admin/objets": pending.objets };

  function page() {
    if (!(path in pages)) return null;
    if (path === "/accueil") return <Home session={session} go={go} endSession={endSession} />;
    if (path === "/signalements") return <MyIncidents token={session.token} endSession={endSession} />;
    if (path === "/objets") return <LostFound token={session.token} endSession={endSession} />;
    if (path === "/interventions") return <TechnicianInterventions token={session.token} endSession={endSession} />;
    if (path === "/mes-reservations") {
      return <MyReservations token={session.token} endSession={endSession} onReserve={() => go("/salles")} />;
    }
    if (path in adminTabs) {
      return <Dashboard session={session} endSession={endSession} tab={adminTabs[path]}
        onTab={tab => go(adminTabPaths[tab])} />;
    }
    return <RoomCatalog token={session.token} canManage={canManage} teacher={role === "TEACHER"}
      readOnly={role === "TECHNICIAN"} endSession={endSession} />;
  }

  return (
    <>
      <NavigationProgress path={path} />
      <Toaster position="top-center" />
      {session ? (
        <AppShell session={session} path={path} pages={pages} badges={badges}
          onNavigate={go} onLogout={logout}>
          {page()}
        </AppShell>
      ) : (
        <div className="flex min-h-dvh flex-col bg-background">
          <header className="relative z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-background px-4 lg:px-8">
            <a className="flex min-h-11 items-center gap-2.5 rounded-lg text-lg font-semibold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              href="/">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground"
                aria-hidden="true">S</span>
              SmartCampus
            </a>
            <nav aria-label="Navigation principale" className="flex items-center gap-1">
              <a href="/inscription" aria-current={registration ? "page" : undefined}
                className={"inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " + (registration
                  ? "bg-brand-600/10 text-brand-700 dark:text-brand-400"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
                Inscription
              </a>
              <a href="/connexion" aria-current={!registration ? "page" : undefined}
                className={"inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " + (!registration
                  ? "bg-brand-600/10 text-brand-700 dark:text-brand-400"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
                Connexion
              </a>
            </nav>
          </header>
          <main className="m-0 w-full max-w-none flex-1 p-0">
            {microsoft ? <MicrosoftGate state={microsoft} onAuthenticated={enter}
                onRegister={startMicrosoftRegistration} onCancel={() => setMicrosoft(null)} />
              : passwordReset ? <ForgotPassword key={emailToken} token={emailToken}
                back={() => { setEmailToken(""); go("/connexion"); }}
                done={(reason) => { setEmailToken(""); setMessage(reason); go("/connexion", true); }} />
              : registration ? <Registration key={emailToken} initialToken={emailToken} microsoft={registrationProof} /> : (
                <>
                  {message && <p className="mx-auto mt-6 max-w-md rounded-xl border border-border bg-card px-4 py-3 text-sm shadow-sm" role="status">{message}</p>}
                  <Login onLogin={enter} onForgot={() => { setMessage(""); go("/mot-de-passe"); }} />
                </>
              )}
          </main>
        </div>
      )}
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
