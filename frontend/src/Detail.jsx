import React, { useState } from "react";
import { ArrowLeft, MapPin, Printer, Check } from "lucide-react";
import { Pill, TypeIcon, Segments, Empty } from "./ui";
import {
  KINDS,
  ACTIONS,
  actions,
  phase,
  ref,
  date,
  hour,
  cash,
  num,
} from "./model";
export default function Detail({ p, user, open }) {
  const [tab, setTab] = useState("overview"),
    [printQuote, setPrintQuote] = useState(false);
  const available = actions(p, user.role),
    stage = phase(p);
  function print() {
    setPrintQuote(true);
    setTimeout(() => {
      window.print();
      setPrintQuote(false);
    }, 80);
  }
  const cells = [
    ["Client", p.client_name],
    ["Chef de projet", p.manager_name || "À affecter"],
    ["Site", [p.address, p.city].join(", ")],
    [
      "Intervention",
      p.scheduled_at
        ? date(p.scheduled_at, { dateStyle: "long" }) +
          " · " +
          hour(p.scheduled_at)
        : "À planifier",
    ],
    ["Techniciens", p.crew.map((x) => x.name).join(", ") || "À affecter"],
  ];
  if (p.power) cells.push(["Puissance souhaitée", num(p.power) + " kWc"]);
  return (
    <>
      <div className="detailpage">
        <a className="back" href="#/dossiers">
          <ArrowLeft size={15} />
          Dossiers
        </a>
        <div className="detailhead">
          <TypeIcon kind={p.kind} />
          <div>
            <span className="sectionkey">
              {ref(p)} · {KINDS[p.kind]}
            </span>
            <h1>{p.title}</h1>
            <small>
              <MapPin size={14} />
              {p.city}
            </small>
          </div>
          <Pill state={p.state} />
        </div>
        <section className="card steps">
          {[
            "Demande",
            "Étude",
            "Planification",
            "Travaux",
            "Règlement",
            "Clôture",
          ].map((k, i) => (
            <div
              key={k}
              className={i < stage ? "done" : i === stage ? "current" : ""}
            >
              <b>{i < stage ? <Check size={13} /> : i + 1}</b>
              <span>{k}</span>
            </div>
          ))}
        </section>
        <Segments
          value={tab}
          set={setTab}
          items={[
            ["overview", "Vue du dossier"],
            ["events", "Historique"],
            ...(user.role === "TECH" ? [] : [["payments", "Règlements"]]),
          ]}
        />
        <div className="detailgrid">
          <div>
            {tab === "overview" ? (
              <section className="card padded">
                <span className="sectionkey">FICHE PROJET</span>
                <h2>Informations du site</h2>
                <div className="facts">
                  {cells.map(([k, v]) => (
                    <div key={k}>
                      <small>{k}</small>
                      <strong>{v}</strong>
                    </div>
                  ))}
                </div>
                <div className="notebox">
                  <h3>
                    {p.kind === "INSTALLATION"
                      ? "Besoin du client"
                      : "Problème signalé"}
                  </h3>
                  <p>{p.description}</p>
                </div>
                {p.study && (
                  <div className="notebox">
                    <h3>
                      {p.kind === "INSTALLATION"
                        ? "Étude technique"
                        : "Diagnostic"}
                    </h3>
                    <p>{p.study}</p>
                  </div>
                )}
              </section>
            ) : tab === "events" ? (
              <section className="card padded">
                <h2>Historique du dossier</h2>
                <div className="timeline">
                  {p.events.map((e) => (
                    <article key={e.id}>
                      <span />
                      <div>
                        <small>
                          {date(e.at_time, {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}{" "}
                          · {hour(e.at_time)}
                        </small>
                        <h3>{e.title}</h3>
                        <p>{e.actor}</p>
                        {e.note && <blockquote>{e.note}</blockquote>}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ) : (
              <section className="card padded">
                <h2>Règlements</h2>
                {p.payments.length ? (
                  p.payments.map((x) => (
                    <div className="payment" key={x.id}>
                      <div>
                        <strong>
                          {x.nature === "DEPOSIT" ? "Acompte de 20 %" : "Solde"}{" "}
                          · {cash(x.amount)}
                        </strong>
                        <small>
                          {x.reference_no} · {date(x.at_time)}
                        </small>
                      </div>
                      <span
                        className={
                          "pill " +
                          (x.status === "CONFIRMED" ? "green" : "amber")
                        }
                      >
                        {
                          {
                            CONFIRMED: "Confirmé",
                            PENDING: "À vérifier",
                            REJECTED: "Refusé",
                          }[x.status]
                        }
                      </span>
                    </div>
                  ))
                ) : (
                  <Empty title="Aucun règlement enregistré" />
                )}
              </section>
            )}
          </div>
          <aside className="detailaside">
            <section className="card padded">
              <span className="sectionkey">SUIVI OPÉRATIONNEL</span>
              <h2>Actions du dossier</h2>
              {available.length ? (
                available.map((k, i) => (
                  <button
                    key={k}
                    className={"btn full " + (i === 0 ? "primary" : "")}
                    onClick={() => open({ type: k, p })}
                  >
                    {k === "assign" && p.manager_id
                      ? "Changer le chef de projet"
                      : k === "plan" && p.state === "PLANNED"
                        ? "Modifier le créneau"
                        : ACTIONS[k]}
                  </button>
                ))
              ) : (
                <p className="footnote">
                  {["CLOSED", "DECLINED"].includes(p.state)
                    ? "Ce dossier est clos."
                    : "La prochaine étape relève d’un autre membre du projet."}
                </p>
              )}
            </section>
            {user.role !== "TECH" && (
              <section className="card padded">
                <span className="sectionkey">FINANCEMENT</span>
                <h2>
                  {p.kind === "INSTALLATION"
                    ? "Devis du projet"
                    : "Coût de l’intervention"}
                </h2>
                {p.total ? (
                  <>
                    <div className="amount">{cash(p.total)}</div>
                    <div className="financial">
                      <span>Confirmé</span>
                      <b>{cash(p.paid)}</b>
                    </div>
                    <div className="financial">
                      <span>Restant</span>
                      <b>{cash(p.total - p.paid)}</b>
                    </div>
                    {p.kind === "INSTALLATION" && (
                      <button className="btn full" onClick={print}>
                        <Printer size={15} />
                        Imprimer le devis
                      </button>
                    )}
                  </>
                ) : (
                  <p className="footnote">
                    Le chiffrage sera disponible après l’étude.
                  </p>
                )}
              </section>
            )}
          </aside>
        </div>
      </div>
      {printQuote && (
        <article className="printquote">
          <h1>Hélios · Devis photovoltaïque</h1>
          <p>
            {ref(p)} · {p.title}
          </p>
          <h2>{p.client_name}</h2>
          <p>
            {p.address}, {p.city}
          </p>
          <h3>Étude technique</h3>
          <p>{p.study}</p>
          <p>Puissance prévue : {num(p.power)} kWc</p>
          <h2>Montant total : {cash(p.total)}</h2>
          <p>
            Acompte de 20 % : {cash(Math.round(Number(p.total) * 20) / 100)}
          </p>
          <p>
            Solde à réception :{" "}
            {cash(p.total - Math.round(Number(p.total) * 20) / 100)}
          </p>
        </article>
      )}
    </>
  );
}
