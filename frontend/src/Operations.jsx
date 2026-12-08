import React, { useState } from "react";
import {
  Plus,
  PackagePlus,
  Pencil,
  Bell,
  Check,
  Search,
  Boxes,
} from "lucide-react";
import { Head, Empty, Segments } from "./ui";
import { ROLES, initials, date, hour, api, go } from "./model";
export function Stock({ stock, user, open }) {
  const [tab, setTab] = useState("parts"),
    [q, setQ] = useState("");
  const admin = user.role === "ADMIN",
    filtered = stock.parts.filter((p) =>
      (p.name + " " + p.sku).toLowerCase().includes(q.toLowerCase()),
    );
  return (
    <>
      <Head
        title="Stock & commandes"
        sub="Consultez les disponibilités et suivez les demandes des équipes terrain."
        action={
          admin && (
            <button
              className="btn primary"
              onClick={() => open({ type: "part" })}
            >
              <Plus size={17} />
              Ajouter une pièce
            </button>
          )
        }
      />
      <section className="card">
        <div className="toolbar">
          <Segments
            items={[
              ["parts", "Catalogue"],
              ["orders", "Commandes (" + stock.orders.length + ")"],
            ]}
            value={tab}
            set={setTab}
          />
          {tab === "parts" && (
            <div className="search">
              <Search size={16} />
              <input
                placeholder="Rechercher une pièce…"
                aria-label="Rechercher une pièce"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          )}
        </div>
        {tab === "parts" ? (
          filtered.length ? (
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Pièce</th>
                    <th>Disponible</th>
                    <th>Seuil</th>
                    <th>État</th>
                    {admin && <th />}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <span className="rowlink">
                          <span className="typeicon repair">
                            <Boxes size={18} />
                          </span>
                          <span>
                            <strong>{x.name}</strong>
                            <small>{x.sku}</small>
                          </span>
                        </span>
                      </td>
                      <td>
                        <strong>{x.on_hand}</strong> {x.unit}
                      </td>
                      <td>{x.threshold_qty}</td>
                      <td>
                        <span
                          className={
                            "pill " +
                            (x.on_hand <= x.threshold_qty ? "amber" : "green")
                          }
                        >
                          {x.on_hand <= x.threshold_qty
                            ? "Au seuil bas"
                            : "Disponible"}
                        </span>
                      </td>
                      {admin && (
                        <td>
                          <button
                            className="iconbtn"
                            title="Réapprovisionner"
                            aria-label={"Réapprovisionner " + x.name}
                            onClick={() => open({ type: "restock", item: x })}
                          >
                            <PackagePlus size={17} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty />
          )
        ) : stock.orders.length ? (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Pièce / dossier</th>
                  <th>Demandé par</th>
                  <th>Qté</th>
                  <th>État</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {stock.orders.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <strong>{x.part_name}</strong>
                      <small className="block">{x.project_title}</small>
                    </td>
                    <td>{x.member_name}</td>
                    <td>{x.qty}</td>
                    <td>
                      <span
                        className={
                          "pill " + (x.status === "PENDING" ? "amber" : "muted")
                        }
                      >
                        {
                          {
                            PENDING: "À traiter",
                            ISSUED: "Délivrée",
                            REJECTED: "Refusée",
                          }[x.status]
                        }
                      </span>
                    </td>
                    <td>
                      {admin && x.status === "PENDING" && (
                        <div className="controls">
                          <button
                            className="btn mini"
                            onClick={() => open({ type: "approve", item: x })}
                          >
                            Délivrer
                          </button>
                          <button
                            className="textbtn"
                            onClick={() => open({ type: "reject", item: x })}
                          >
                            Refuser
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Aucune commande">
            Les chefs de projet et techniciens peuvent demander des pièces
            depuis une mission planifiée ou en cours.
          </Empty>
        )}
      </section>
    </>
  );
}
export function Team({ team, user, open }) {
  const [q, setQ] = useState(""),
    [role, setRole] = useState("ALL"),
    admin = user.role === "ADMIN";
  const rows = team.filter(
    (m) =>
      (role === "ALL" || m.role === role) &&
      (m.name + " " + m.phone).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <Head
        title="Annuaire"
        sub="Les contacts et les rôles de votre espace photovoltaïque."
        action={
          admin && (
            <button
              className="btn primary"
              onClick={() => open({ type: "member" })}
            >
              <Plus size={17} />
              Créer un compte
            </button>
          )
        }
      />
      <section className="card">
        <div className="toolbar">
          <div className="search">
            <Search size={17} />
            <input
              aria-label="Rechercher un contact"
              placeholder="Rechercher un contact…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <select
            aria-label="Filtrer par rôle"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="ALL">Tous les rôles</option>
            {Object.entries(ROLES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        {rows.length ? (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Rôle</th>
                  <th>Téléphone</th>
                  <th>État</th>
                  {admin && <th />}
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <span className="rowlink">
                        <span className="avatar">{initials(m.name)}</span>
                        <strong>{m.name}</strong>
                      </span>
                    </td>
                    <td>{ROLES[m.role]}</td>
                    <td>{m.phone}</td>
                    <td>
                      <span
                        className={"pill " + (m.enabled ? "green" : "muted")}
                      >
                        {m.enabled ? "Actif" : "Désactivé"}
                      </span>
                    </td>
                    {admin && (
                      <td>
                        <button
                          className="iconbtn"
                          aria-label={"Modifier " + m.name}
                          onClick={() => open({ type: "editMember", item: m })}
                        >
                          <Pencil size={15} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty />
        )}
      </section>
    </>
  );
}
export function Notices({ notices, refresh, onError }) {
  const [filter, setFilter] = useState("ALL"),
    list = notices.filter((n) => filter === "ALL" || !n.seen);
  async function read(n, navigate) {
    try {
      await api("/notifications/" + n.id + "/read", {});
      await refresh();
      if (navigate) go("/dossier/" + n.project_id);
    } catch (e) {
      onError(e.message);
    }
  }
  return (
    <>
      <Head
        title="Notifications"
        sub="Les changements d’étape et les nouvelles demandes de votre espace."
      />
      <section className="card">
        <div className="toolbar">
          <Segments
            items={[
              ["ALL", "Toutes"],
              ["NEW", "Non lues"],
            ]}
            value={filter}
            set={setFilter}
          />
        </div>
        {list.length ? (
          list.map((n) => (
            <div key={n.id} className={"notice " + (n.seen ? "" : "unread")}>
              <span className="typeicon repair">
                <Bell size={16} />
              </span>
              <button className="noticebtn" onClick={() => read(n, true)}>
                <strong>{n.title}</strong>
                <span>{n.project_title}</span>
                <small>
                  {date(n.at_time, { day: "numeric", month: "long" })} ·{" "}
                  {hour(n.at_time)}
                </small>
              </button>
              {!n.seen && (
                <button
                  className="iconbtn"
                  title="Marquer comme lue"
                  aria-label="Marquer comme lue"
                  onClick={() => read(n, false)}
                >
                  <Check size={16} />
                </button>
              )}
            </div>
          ))
        ) : (
          <Empty title="Aucune notification" />
        )}
      </section>
    </>
  );
}
