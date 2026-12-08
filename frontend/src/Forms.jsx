import React, { useState, useRef } from "react";
import { ClipboardList } from "lucide-react";
import { Field, Modal, Err, Segments } from "./ui";
import { api, ROLES, KINDS, ACTIONS, cash, siteDay, hour } from "./model";
const TITLES = {
  new: "Nouvelle demande",
  part: "Ajouter une pièce",
  restock: "Réapprovisionner",
  member: "Créer un compte",
  editMember: "Modifier le compte",
  approve: "Délivrer les pièces",
  reject: "Refuser la commande",
};
export default function Forms({ form, team, stock, user, onClose, onDone }) {
  const { type, p = {}, item = {} } = form;
  const [kind, setKind] = useState("INSTALLATION"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [day, setDay] = useState(p.scheduled_at ? siteDay(p.scheduled_at) : "");
  const key = useRef(crypto.randomUUID()),
    inFlight = useRef(false);
  const req = (name, label, opts = {}) => (
    <Field label={label} wide={opts.wide}>
      <input
        name={name}
        required
        {...Object.fromEntries(
          Object.entries(opts).filter(([k]) => k !== "wide"),
        )}
      />
    </Field>
  );
  const area = (name, label, value = "") => (
    <Field wide label={label}>
      <textarea
        rows="3"
        required
        name={name}
        defaultValue={value || ""}
        maxLength={1800}
      />
    </Field>
  );
  const select = (name, label, options, current = "") => (
    <Field wide label={label}>
      <select name={name} required defaultValue={current || ""}>
        <option value="" disabled>
          Sélectionner…
        </option>
        {options.map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </Field>
  );
  const members = (role) =>
    team.filter((m) => m.role === role && m.enabled).map((m) => [m.id, m.name]);
  const due =
    p.state === "DEPOSIT_DUE"
      ? Math.round(Number(p.total) * 20) / 100
      : Number(p.total) - Number(p.paid);
  const descriptions = {
    accept:
      "L’acceptation du devis de " +
      cash(p.total) +
      " ouvre le règlement de l’acompte de 20 %.",
    decline: "Le refus clôturera cette demande d’installation.",
    start:
      "La mission passera en travaux et le client pourra suivre son avancement.",
    validate: "Les travaux seront transmis au client pour réception.",
    receive: "La réception ouvrira le règlement du solde.",
    satisfied: "La validation ouvrira le règlement de l’intervention.",
    confirm:
      "Confirmez la réception effective du virement de " +
      cash((p.payments || []).find((x) => x.status === "PENDING")?.amount) +
      " avant de poursuivre.",
    approve:
      "La délivrance de " +
      item.qty +
      " unité(s) sera déduite du stock disponible.",
    reject: "Cette demande de pièces sera marquée comme refusée.",
  };
  async function submit(e) {
    e.preventDefault();
    if (inFlight.current) return;
    const fd = new FormData(e.currentTarget),
      b = Object.fromEntries(fd);
    if (type === "plan") {
      b.crew = fd.getAll("crew");
      if (!b.crew.length) {
        setError("Sélectionnez au moins un technicien.");
        return;
      }
      b.scheduled_at = b.day + "T" + b.time;
    }
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      let result;
      switch (type) {
        case "new":
          result = await api("/projects", { ...b, kind });
          break;
        case "part":
          result = await api("/stock/parts", b);
          break;
        case "restock":
          result = await api("/stock/parts/" + item.id + "/restock", b);
          break;
        case "member":
          result = await api("/team", b);
          break;
        case "editMember":
          result = await api(
            "/team/" + item.id,
            { ...b, enabled: b.enabled === "on" },
            "PATCH",
          );
          break;
        case "approve":
        case "reject":
          result = await api("/stock/orders/" + item.id + "/" + type, {});
          break;
        case "order":
          result = await api("/stock/orders", {
            ...b,
            project_id: p.id,
            request_key: key.current,
          });
          break;
        default:
          result = await api("/projects/" + p.id + "/actions/" + type, {
            ...b,
            revision: p.revision,
          });
      }
      await onDone(result);
    } catch (err) {
      setError(err.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  const title = TITLES[type] || ACTIONS[type];
  return (
    <Modal
      title={title}
      close={() => {
        if (!inFlight.current) onClose();
      }}
    >
      <form onSubmit={submit}>
        <div className="formbody">
          {p.title && (
            <div className="context">
              <ClipboardList size={17} />
              {p.title}
            </div>
          )}
          {descriptions[type] && (
            <p className="confirmtext">{descriptions[type]}</p>
          )}
          <div className="formgrid">
            {type === "new" && (
              <>
                <div className="wide">
                  <Segments
                    value={kind}
                    set={setKind}
                    items={Object.entries(KINDS)}
                  />
                </div>
                {user.role === "ADMIN" &&
                  select("client_id", "Client", members("CLIENT"))}
                {req("title", "Nom du site ou du projet", {
                  wide: true,
                  maxLength: 140,
                  placeholder: "Ex. Résidence Al Manar",
                })}
                {req("city", "Ville", { maxLength: 80 })}
                {kind === "INSTALLATION" &&
                  req("power", "Puissance souhaitée (kWc)", {
                    type: "number",
                    min: 0.01,
                    max: 999999999.99,
                    step: "0.01",
                  })}
                {req("address", "Adresse du site", {
                  wide: true,
                  maxLength: 220,
                })}
                {area(
                  "description",
                  kind === "INSTALLATION"
                    ? "Besoin et contraintes du site"
                    : "Description du problème",
                )}
              </>
            )}
            {type === "assign" &&
              select(
                "manager_id",
                "Chef de projet",
                members("MANAGER"),
                p.manager_id,
              )}
            {(type === "quote" ||
              (type === "plan" && p.kind === "MAINTENANCE")) && (
              <>
                {area(
                  "study",
                  type === "quote"
                    ? "Étude technique"
                    : "Diagnostic de maintenance",
                  p.study,
                )}
                {req(
                  "total",
                  type === "quote"
                    ? "Montant total du devis (MAD)"
                    : "Coût de l’intervention (MAD)",
                  {
                    wide: true,
                    type: "number",
                    min: 0.01,
                    step: ".01",
                    max: 999999999.99,
                    defaultValue: p.total || "",
                  },
                )}
              </>
            )}
            {type === "plan" && (
              <>
                <Field label="Date">
                  <input
                    required
                    type="date"
                    name="day"
                    min={siteDay(new Date())}
                    value={day}
                    onChange={(e) => setDay(e.target.value)}
                  />
                </Field>
                <Field label="Créneau d’une heure">
                  <select
                    name="time"
                    defaultValue={
                      p.scheduled_at ? hour(p.scheduled_at) : "09:00"
                    }
                  >
                    {Array.from(
                      { length: 24 },
                      (_, i) => String(i).padStart(2, "0") + ":00",
                    ).map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </Field>
                <fieldset className="wide checklist">
                  <legend>Techniciens affectés</legend>
                  {members("TECH").map(([id, name]) => (
                    <label key={id}>
                      <input
                        type="checkbox"
                        name="crew"
                        value={id}
                        defaultChecked={p.crew?.some((c) => c.member_id === id)}
                      />
                      {name}
                    </label>
                  ))}
                </fieldset>
              </>
            )}
            {type === "pay" && (
              <>
                <div className="hint wide">
                  Virement à déclarer <strong>{cash(due)}</strong>. Saisissez la
                  référence de votre versement bancaire pour vérification par
                  l’administration.
                </div>
                {req("reference", "Référence du virement", {
                  wide: true,
                  maxLength: 100,
                })}
              </>
            )}
            {["finish", "correct", "revisit", "rejectPayment"].includes(type) &&
              area(
                "note",
                {
                  finish: "Compte rendu de l’intervention",
                  correct: "Corrections à réaliser",
                  revisit: "Motif de la reprise",
                  rejectPayment: "Motif de l’écart",
                }[type],
              )}
            {type === "order" && (
              <>
                {select(
                  "part_id",
                  "Pièce demandée",
                  stock.parts.map((x) => [x.id, x.name + " · " + x.sku]),
                )}
                {req("qty", "Quantité", {
                  type: "number",
                  min: 1,
                  max: 1000000,
                  defaultValue: 1,
                })}
              </>
            )}
            {type === "part" && (
              <>
                {req("name", "Désignation", { wide: true, maxLength: 140 })}
                {req("sku", "Référence", { maxLength: 40 })}
                {req("unit", "Unité", {
                  maxLength: 40,
                  placeholder: "Ex. paire",
                })}
                {req("on_hand", "Quantité initiale", {
                  type: "number",
                  min: 0,
                  max: 1000000,
                })}
                {req("threshold_qty", "Seuil d’alerte", {
                  type: "number",
                  min: 0,
                  max: 1000000,
                })}
              </>
            )}
            {type === "restock" && (
              <>
                <div className="hint wide">
                  {item.name} · stock actuel {item.on_hand} ({item.unit})
                </div>
                {req("qty", "Quantité reçue", {
                  type: "number",
                  min: 1,
                  max: 1000000,
                  wide: true,
                })}
              </>
            )}
            {["member", "editMember"].includes(type) &&
              req("name", "Nom complet", {
                wide: true,
                maxLength: 100,
                defaultValue: item.name || "",
              })}
            {type === "member" && (
              <>
                {req("phone", "Téléphone", {
                  type: "tel",
                  wide: true,
                  placeholder: "+212…",
                })}
                {select("role", "Rôle", Object.entries(ROLES))}
                {req("password", "Mot de passe initial", {
                  type: "password",
                  minLength: 10,
                  maxLength: 150,
                  wide: true,
                })}
              </>
            )}
            {type === "editMember" && (
              <label className="tick wide">
                <input
                  type="checkbox"
                  name="enabled"
                  defaultChecked={item.enabled}
                />
                Compte actif
              </label>
            )}
          </div>
          <Err error={error} />
        </div>
        <div className="modalfoot">
          <button
            type="button"
            disabled={busy}
            className="btn"
            onClick={onClose}
          >
            Annuler
          </button>
          <button className="btn primary" disabled={busy}>
            {busy
              ? "Enregistrement…"
              : type === "new"
                ? "Créer la demande"
                : type === "quote"
                  ? "Envoyer le devis"
                  : type === "plan"
                    ? "Enregistrer le créneau"
                    : "Confirmer"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
