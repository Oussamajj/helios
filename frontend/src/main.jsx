import React, { useEffect, useRef, useState, useCallback } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  FolderKanban,
  CalendarDays,
  Boxes,
  UsersRound,
  ChartNoAxesColumn,
  Bell,
  LogOut,
  Menu,
  X,
  PanelTop,
  Check,
  LoaderCircle,
  ChevronRight,
} from "lucide-react";
import "@fontsource-variable/dm-sans/wght.css";
import "./styles.css";
import { api, ROLES, date, initials, go } from "./model";
import { Brand, Err, Empty } from "./ui";
import Auth from "./Auth";
import { Dashboard, Dossiers, Planning, Reports } from "./Portfolio";
import { Stock, Team, Notices } from "./Operations";
import Detail from "./Detail";
import Forms from "./Forms";

const MENU = [
  ["overview", "Vue d’ensemble", LayoutDashboard],
  ["dossiers", "Dossiers", FolderKanban],
  ["planning", "Planning", CalendarDays],
  ["stock", "Stock & commandes", Boxes, ["ADMIN", "MANAGER", "TECH"]],
  ["equipe", "Annuaire", UsersRound, ["ADMIN", "MANAGER"]],
  ["rapports", "Rapports", ChartNoAxesColumn, ["ADMIN", "MANAGER", "CLIENT"]],
  ["notifications", "Notifications", Bell],
];
const path = () => window.location.hash.replace(/^#\/?/, "") || "overview";
const fresh = () => ({
  rows: [],
  notices: [],
  team: [],
  stock: { parts: [], orders: [] },
});
function App() {
  const [user, setUser] = useState(null),
    [ready, setReady] = useState(false),
    [demo, setDemo] = useState(false),
    [route, setRoute] = useState(path),
    [data, setData] = useState(fresh),
    [detail, setDetail] = useState(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [flash, setFlash] = useState(""),
    [form, setForm] = useState(null),
    [mobile, setMobile] = useState(false);
  const version = useRef(0),
    detailVersion = useRef(0);
  const [page, id] = route.split("/"),
    links = MENU.filter((item) => !item[3] || item[3].includes(user?.role)),
    pageKey = page === "dossier" ? "dossiers" : page;
  useEffect(() => {
    function change() {
      setRoute(path());
      setMobile(false);
      setForm(null);
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    (async () => {
      try {
        setDemo((await api("/auth/config")).demo);
        setUser(await api("/auth/me"));
      } catch (e) {
        if (e.status !== 401) setError(e.message);
      } finally {
        setReady(true);
      }
    })();
  }, []);
  const clear = useCallback(() => {
    ++version.current;
    ++detailVersion.current;
    setForm(null);
    setDetail(null);
    setUser(null);
    setData(fresh());
    setError("");
    setLoading(true);
    go("/overview");
  }, []);
  const handleError = useCallback(
    (e) => {
      if (e.status === 401) clear();
      else setError(e.message);
    },
    [clear],
  );
  const refresh = useCallback(async () => {
    if (!user) return;
    const seq = ++version.current;
    try {
      const [rows, notices, team, stock] = await Promise.all([
        api("/projects"),
        api("/notifications"),
        ["ADMIN", "MANAGER"].includes(user.role) ? api("/team") : [],
        user.role !== "CLIENT" ? api("/stock") : { parts: [], orders: [] },
      ]);
      if (seq === version.current) {
        setData({ rows, notices, team, stock });
        setError("");
      }
    } catch (e) {
      if (seq === version.current) handleError(e);
    } finally {
      if (seq === version.current) setLoading(false);
    }
  }, [user, handleError]);
  const loadDetail = useCallback(async () => {
    const seq = ++detailVersion.current;
    if (!user || page !== "dossier" || !id) return;
    try {
      const p = await api("/projects/" + encodeURIComponent(id));
      if (seq === detailVersion.current) setDetail(p);
    } catch (e) {
      if (seq === detailVersion.current) {
        setDetail(null);
        handleError(e);
      }
    }
  }, [user, page, id, handleError]);
  useEffect(() => {
    refresh();
    if (user) {
      const t = setInterval(() => {
        if (!document.hidden) refresh();
      }, 45000);
      return () => clearInterval(t);
    }
  }, [refresh, user]);
  useEffect(() => {
    setDetail(null);
    loadDetail();
    return () => {
      ++detailVersion.current;
    };
  }, [loadDetail]);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(""), 3500);
    return () => clearTimeout(t);
  }, [flash]);
  const notifyCount = data.notices.filter((n) => !n.seen).length;
  async function done(result) {
    let creating = form?.type === "new";
    setForm(null);
    setFlash("Enregistrement effectué");
    await refresh();
    if (creating) go("/dossier/" + result.id);
    else await loadDetail();
  }
  async function logout() {
    try {
      await api("/auth/logout", {});
      clear();
    } catch (e) {
      setError(e.message);
    }
  }
  if (!ready)
    return (
      <div className="splash">
        <Brand />
        <LoaderCircle className="spin" />
      </div>
    );
  if (!user)
    return (
      <Auth
        demo={demo}
        initialError={error}
        onLogin={(u) => {
          setError("");
          setUser(u);
          setLoading(true);
        }}
      />
    );
  function nav(k, title, I) {
    return (
      <a
        key={k}
        href={"#/" + k}
        className={"navlink " + (pageKey === k ? "active" : "")}
        aria-current={pageKey === k ? "page" : undefined}
      >
        <I size={18} />
        <span>{title}</span>
        {k === "notifications" && notifyCount > 0 && <em>{notifyCount}</em>}
      </a>
    );
  }
  const newProject = () => setForm({ type: "new" });
  return (
    <div className="shell">
      <a
        className="skip"
        href="#maincontent"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("maincontent")?.focus();
        }}
      >
        Aller au contenu
      </a>
      {mobile && (
        <button
          className="mobileshade"
          aria-label="Fermer le menu"
          onClick={() => setMobile(false)}
        />
      )}
      <aside className={"sidebar " + (mobile ? "opened" : "")}>
        <div className="sidebrand">
          <Brand />
          <button
            className="mobileonly iconbtn"
            onClick={() => setMobile(false)}
            aria-label="Fermer le menu"
          >
            <X />
          </button>
        </div>
        <div className="workspace">
          <span className="workspaceicon">
            <PanelTop size={19} />
          </span>
          <div>
            <strong>Espace solaire</strong>
            <small>Gestion des opérations</small>
          </div>
        </div>
        <nav>
          <span className="navtitle">ESPACE DE TRAVAIL</span>
          {links
            .filter((x) => ["overview", "dossiers", "planning"].includes(x[0]))
            .map((x) => nav(...x))}
          <span className="navtitle second">GESTION</span>
          {links
            .filter((x) => !["overview", "dossiers", "planning"].includes(x[0]))
            .map((x) => nav(...x))}
        </nav>
        <div className="sidebottom">
          {demo && (
            <div className="demostatus">
              <span />
              Mode démonstration
            </div>
          )}
          <div className="profile">
            <span className="avatar">{initials(user.name)}</span>
            <span>
              <strong>{user.name}</strong>
              <small>{ROLES[user.role]}</small>
            </span>
            <button
              onClick={logout}
              aria-label="Se déconnecter"
              title="Se déconnecter"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <div className="mainpanel">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="mobileonly iconbtn"
              aria-label="Ouvrir le menu"
              onClick={() => setMobile(true)}
            >
              <Menu size={19} />
            </button>
            <span>Opérations</span>
            <ChevronRight size={13} />
            <strong>
              {links.find((x) => x[0] === pageKey)?.[1] || "Espace"}
            </strong>
          </div>
          <div className="topright">
            <span className="todaydate">
              <CalendarDays size={15} />
              {date(new Date(), {
                weekday: "short",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
            <a
              href="#/notifications"
              className="bell"
              aria-label={"Notifications, " + notifyCount + " non lues"}
            >
              <Bell size={18} />
              {notifyCount > 0 && <i />}
            </a>
          </div>
        </header>
        <main id="maincontent" tabIndex="-1" className="content">
          <Err error={error} />
          {error && (
            <button
              className="btn retry"
              onClick={() => {
                refresh();
                loadDetail();
              }}
            >
              Réessayer
            </button>
          )}
          {loading ? (
            <div className="empty">
              <LoaderCircle className="spin" />
              Chargement de l’espace…
            </div>
          ) : page === "overview" ? (
            <Dashboard {...data} user={user} newProject={newProject} />
          ) : page === "dossiers" ? (
            <Dossiers
              key={route}
              rows={data.rows}
              initial={id}
              user={user}
              newProject={newProject}
            />
          ) : page === "dossier" ? (
            detail?.id === id ? (
              <Detail key={id} p={detail} user={user} open={setForm} />
            ) : (
              <Empty
                title={
                  error ? "Dossier indisponible" : "Chargement du dossier…"
                }
              />
            )
          ) : page === "planning" ? (
            <Planning rows={data.rows} />
          ) : page === "rapports" && user.role !== "TECH" ? (
            <Reports rows={data.rows} />
          ) : page === "stock" && user.role !== "CLIENT" ? (
            <Stock stock={data.stock} user={user} open={setForm} />
          ) : page === "equipe" && ["ADMIN", "MANAGER"].includes(user.role) ? (
            <Team team={data.team} user={user} open={setForm} />
          ) : page === "notifications" ? (
            <Notices
              notices={data.notices}
              refresh={refresh}
              onError={setError}
            />
          ) : (
            <Empty title="Page indisponible">
              <a href="#/overview">Revenir à la vue d’ensemble</a>
            </Empty>
          )}
        </main>
      </div>
      {form && (
        <Forms
          key={form.type + (form.item?.id || "")}
          form={form}
          team={data.team}
          stock={data.stock}
          user={user}
          onClose={() => setForm(null)}
          onDone={done}
        />
      )}
      {flash && (
        <div className="toast" role="status">
          <Check size={16} />
          {flash}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
