import React, { useState } from "react";
import {
  Plus,
  FolderKanban,
  CalendarDays,
  Wallet,
  Boxes,
  Search,
  ChevronRight,
  ChevronLeft,
  Sun,
  FileDown,
  CheckCheck,
} from "lucide-react";
import { TypeIcon, Pill, Empty, Head, Segments } from "./ui";
import {
  KINDS,
  STATES,
  active,
  planned,
  sum,
  num,
  date,
  hour,
  cash,
  ref,
  go,
  csv,
  siteDay,
} from "./model";

export function ProjectsTable({ rows, compact = false }) {
  if (!rows.length)
    return (
      <Empty title="Aucun dossier à afficher">
        Les dossiers correspondant à votre sélection apparaîtront ici.
      </Empty>
    );
  return (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            <th>Dossier</th>
            {!compact && <th>Client</th>}
            <th>Activité</th>
            <th>Statut</th>
            {!compact && <th>Chef de projet</th>}
            <th aria-label="Ouvrir" />
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td>
                <a className="rowlink" href={"#/dossier/" + p.id}>
                  <TypeIcon kind={p.kind} />
                  <span>
                    <strong>{p.title}</strong>
                    <small>
                      {ref(p)} <b>·</b> {p.city}
                    </small>
                  </span>
                </a>
              </td>
              {!compact && <td>{p.client_name}</td>}
              <td>{KINDS[p.kind]}</td>
              <td>
                <Pill state={p.state} />
              </td>
              {!compact && <td>{p.manager_name || "À affecter"}</td>}
              <td>
                <a
                  className="iconlink"
                  aria-label={"Ouvrir " + p.title}
                  href={"#/dossier/" + p.id}
                >
                  <ChevronRight size={16} />
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Metric({ icon: I, label, value, foot, tint, link }) {
  return (
    <button className="metric" onClick={() => go(link)}>
      <span className="metricname">
        <span className={"metricicon " + tint}>
          <I size={18} />
        </span>
        {label}
      </span>
      <strong>{value}</strong>
      <small>{foot}</small>
    </button>
  );
}
export function Dashboard({ rows, stock, user, newProject }) {
  const [type, setType] = useState("ALL");
  const installs = rows.filter((p) => p.kind === "INSTALLATION"),
    maint = rows.length - installs.length,
    open = rows.filter(active),
    sched = planned(rows),
    review = rows.filter((p) => p.state.endsWith("_REVIEW")).length;
  const low = stock.parts.filter((p) => p.on_hand <= p.threshold_qty).length;
  const administrative = user.role === "ADMIN",
    staff = user.role !== "CLIENT";
  return (
    <>
      <Head
        title="Vue d’ensemble"
        sub="Vos projets photovoltaïques et vos opérations terrain."
        action={
          ["ADMIN", "CLIENT"].includes(user.role) && (
            <button className="btn primary" onClick={newProject}>
              <Plus size={18} />
              Nouvelle demande
            </button>
          )
        }
      />
      <section className="hero">
        <div className="heroimg" />
        <div className="heroink">
          <span className="herokey">
            <Sun size={15} /> PORTEFEUILLE SOLAIRE
          </span>
          <div className="heronum">
            {num(sum(installs, "power"))}
            <small> kWc</small>
          </div>
          <p>Puissance cumulée des installations suivies</p>
          <div className="herochips">
            <span>
              <i />
              {installs.length} installation{installs.length !== 1 ? "s" : ""}
            </span>
            <span>
              <i />
              {maint} maintenance{maint !== 1 ? "s" : ""}
            </span>
          </div>
        </div>
      </section>
      <div className="metrics">
        <Metric
          icon={FolderKanban}
          label="Dossiers actifs"
          value={open.length}
          foot={rows.length + " dossiers au total"}
          tint="mint"
          link="/dossiers/actifs"
        />
        <Metric
          icon={CalendarDays}
          label="Interventions"
          value={sched.length}
          foot="Planifiées ou en cours"
          tint="sky"
          link="/planning"
        />
        <Metric
          icon={administrative ? Wallet : CheckCheck}
          label={administrative ? "Paiements à vérifier" : "Projets clôturés"}
          value={
            administrative
              ? review
              : rows.filter((p) => p.state === "CLOSED").length
          }
          foot={administrative ? "Versements déclarés" : "Dossiers finalisés"}
          tint="amber"
          link={administrative ? "/dossiers/paiements" : "/dossiers/clotures"}
        />
        <Metric
          icon={staff ? Boxes : Wallet}
          label={staff ? "Alertes de stock" : "Versements confirmés"}
          value={staff ? low : cash(sum(rows, "paid"))}
          foot={staff ? "Références au seuil bas" : "Total enregistré"}
          tint="violet"
          link={staff ? "/stock" : "/rapports"}
        />
      </div>
      <div className="dashgrid">
        <section className="card">
          <div className="cardhead">
            <div>
              <span className="sectionkey">PORTEFEUILLE</span>
              <h2>Dossiers récents</h2>
            </div>
            <a className="textbtn" href="#/dossiers">
              Tout voir
            </a>
          </div>
          <div className="cardfilters">
            <Segments
              value={type}
              set={setType}
              items={[
                ["ALL", "Tous"],
                ["INSTALLATION", "Installations"],
                ["MAINTENANCE", "Maintenances"],
              ]}
            />
          </div>
          <ProjectsTable
            compact
            rows={rows
              .filter((p) => type === "ALL" || p.kind === type)
              .slice(0, 5)}
          />
        </section>
        <section className="card agenda">
          <div className="cardhead">
            <div>
              <span className="sectionkey">TERRAIN</span>
              <h2>Planning</h2>
            </div>
            <a
              className="iconbtn"
              href="#/planning"
              aria-label="Ouvrir le planning"
            >
              <CalendarDays size={18} />
            </a>
          </div>
          {sched.length ? (
            <div className="agendalist">
              {sched.slice(0, 4).map((p) => (
                <a key={p.id} href={"#/dossier/" + p.id} className="agendaitem">
                  <div className="datebox">
                    <small>
                      {date(p.scheduled_at, { month: "short" }).replace(
                        ".",
                        "",
                      )}
                    </small>
                    <strong>{date(p.scheduled_at, { day: "2-digit" })}</strong>
                  </div>
                  <div>
                    <small
                      className={
                        "activitytag " +
                        (p.kind === "INSTALLATION" ? "gold" : "teal")
                      }
                    >
                      {KINDS[p.kind]}
                    </small>
                    <strong>{p.title}</strong>
                    <small>
                      {hour(p.scheduled_at)} <b>·</b> {p.city}
                    </small>
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <Empty title="Aucune intervention prévue" />
          )}
          <a className="agendafoot" href="#/planning">
            Consulter le planning <CalendarDays size={15} />
          </a>
        </section>
      </div>
    </>
  );
}
export function Dossiers({ rows, newProject, user, initial = "" }) {
  const [q, setQ] = useState(""),
    [kind, setKind] = useState("ALL"),
    [state, setState] = useState(
      { actifs: "ACTIVE", paiements: "PAY", clotures: "CLOSED" }[initial] ||
        "ALL",
    );
  const normalize = (s) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const filtered = rows.filter(
    (p) =>
      (kind === "ALL" || p.kind === kind) &&
      (state === "ALL" ||
        (state === "ACTIVE"
          ? active(p)
          : state === "PAY"
            ? p.state.endsWith("_REVIEW")
            : p.state === state)) &&
      normalize([p.title, ref(p), p.city, p.client_name].join(" ")).includes(
        normalize(q),
      ),
  );
  return (
    <>
      <Head
        title="Dossiers"
        sub="Retrouvez les demandes, devis et chantiers de votre portefeuille."
        action={
          ["ADMIN", "CLIENT"].includes(user.role) && (
            <button className="btn primary" onClick={newProject}>
              <Plus size={17} />
              Nouvelle demande
            </button>
          )
        }
      />
      <section className="card">
        <div className="toolbar">
          <div className="search">
            <Search size={17} />
            <input
              aria-label="Rechercher un dossier"
              placeholder="Rechercher un dossier…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <select
            aria-label="Filtrer par activité"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          >
            <option value="ALL">Toutes les activités</option>
            {Object.entries(KINDS).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrer par statut"
            value={state}
            onChange={(e) => setState(e.target.value)}
          >
            <option value="ALL">Tous les statuts</option>
            <option value="ACTIVE">Dossiers actifs</option>
            <option value="PAY">Paiements à vérifier</option>
            {Object.entries(STATES).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <ProjectsTable rows={filtered} />
        <div className="tablefoot">{filtered.length} dossier(s) affiché(s)</div>
      </section>
    </>
  );
}
export function Planning({ rows }) {
  const [shift, setShift] = useState(0);
  const monday = new Date(siteDay(new Date()) + "T12:00:00Z");
  monday.setUTCDate(
    monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7) + shift * 7,
  );
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setUTCDate(d.getUTCDate() + i);
    return d;
  });
  const scheduled = rows
    .filter((p) => p.scheduled_at)
    .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
  return (
    <>
      <Head
        title="Planning terrain"
        sub="Consultez les affectations et les visites de la semaine."
      />
      <section className="card">
        <div className="cardhead weekhead">
          <div>
            <span className="sectionkey">SEMAINE DU</span>
            <h2>
              {date(monday, { day: "numeric", month: "long", year: "numeric" })}
            </h2>
          </div>
          <div className="controls">
            <button
              className="iconbtn"
              aria-label="Semaine précédente"
              onClick={() => setShift(shift - 1)}
            >
              <ChevronLeft size={18} />
            </button>
            <button className="btn" onClick={() => setShift(0)}>
              Cette semaine
            </button>
            <button
              className="iconbtn"
              aria-label="Semaine suivante"
              onClick={() => setShift(shift + 1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        {days.map((d) => {
          const tasks = scheduled.filter(
            (p) => siteDay(p.scheduled_at) === siteDay(d),
          );
          return (
            <div
              className={
                "dayrow " + (siteDay(d) === siteDay(new Date()) ? "today" : "")
              }
              key={d}
            >
              <div className="dayname">
                {date(d, { weekday: "short" })}
                <strong>{date(d, { day: "2-digit" })}</strong>
              </div>
              <div className="daytasks">
                {tasks.length ? (
                  tasks.map((p) => (
                    <a
                      href={"#/dossier/" + p.id}
                      className="mission"
                      key={p.id}
                    >
                      <TypeIcon kind={p.kind} />
                      <span>
                        <strong>{p.title}</strong>
                        <small>
                          {hour(p.scheduled_at)} · {p.city}
                        </small>
                      </span>
                      <Pill state={p.state} />
                    </a>
                  ))
                ) : (
                  <small>Aucune intervention</small>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </>
  );
}
export function Reports({ rows }) {
  const used = rows.filter((p) => p.total && p.state !== "DECLINED"),
    total = sum(used, "total"),
    paid = sum(used, "paid");
  const counts = Object.entries(STATES)
    .map(([k, v]) => [v, rows.filter((p) => p.state === k).length])
    .filter((x) => x[1])
    .sort((a, b) => b[1] - a[1]);
  return (
    <>
      <Head
        title="Rapports"
        sub="Synthèse opérationnelle et financière de vos dossiers."
        action={
          <button
            className="btn"
            onClick={() =>
              csv(
                "helios-rapport.csv",
                [
                  "Dossier",
                  "Site",
                  "Type",
                  "État",
                  "Ville",
                  "Puissance (kWc)",
                  "Devis (MAD)",
                  "Confirmé (MAD)",
                ],
                rows.map((p) => [
                  ref(p),
                  p.title,
                  KINDS[p.kind],
                  STATES[p.state],
                  p.city,
                  p.power,
                  p.total,
                  p.paid,
                ]),
              )
            }
          >
            <FileDown size={17} />
            Exporter en CSV
          </button>
        }
      />
      <div className="reportmetrics">
        {[
          ["Dossiers suivis", rows.length],
          ["Montants chiffrés", cash(total)],
          ["Règlements confirmés", cash(paid)],
        ].map(([k, v]) => (
          <div className="card kpi" key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="reportgrid">
        <section className="card padded">
          <span className="sectionkey">AVANCEMENT</span>
          <h2>Dossiers par étape</h2>
          {counts.length ? (
            counts.map(([k, v]) => (
              <div className="barrow" key={k}>
                <span>{k}</span>
                <b>{v}</b>
                <div>
                  <i style={{ width: (100 * v) / counts[0][1] + "%" }} />
                </div>
              </div>
            ))
          ) : (
            <Empty />
          )}
        </section>
        <section className="card padded">
          <span className="sectionkey">FINANCES</span>
          <h2>Suivi des règlements</h2>
          <div className="financial">
            <span>Montants chiffrés hors refus</span>
            <b>{cash(total)}</b>
          </div>
          <div className="financial">
            <span>Versements confirmés</span>
            <b>{cash(paid)}</b>
          </div>
          <div className="financial total">
            <span>Écart à encaisser¹</span>
            <b>{cash(total - paid)}</b>
          </div>
          <p className="footnote">
            ¹ Inclut les devis en attente d’acceptation et les interventions
            chiffrées.
          </p>
        </section>
      </div>
    </>
  );
}
