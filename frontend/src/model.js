export const ROLES = {
  ADMIN: "Administrateur",
  MANAGER: "Chef de projet",
  TECH: "Technicien",
  CLIENT: "Client",
};
export const KINDS = {
  INSTALLATION: "Installation",
  MAINTENANCE: "Maintenance",
};
export const STATES = {
  NEW: "Nouvelle demande",
  ASSIGNED: "À étudier",
  QUOTE_SENT: "Devis envoyé",
  DECLINED: "Devis refusé",
  DEPOSIT_DUE: "Acompte attendu",
  DEPOSIT_REVIEW: "Acompte à vérifier",
  TO_PLAN: "À planifier",
  PLANNED: "Planifié",
  IN_PROGRESS: "En travaux",
  CHECKING: "À contrôler",
  RECEPTION: "À réceptionner",
  FEEDBACK: "Avis attendu",
  REVISIT: "À reprendre",
  BALANCE_DUE: "Solde attendu",
  BALANCE_REVIEW: "Solde à vérifier",
  CLOSED: "Clôturé",
};
export const FINISHED = ["CLOSED", "DECLINED"];
export const cash = (n) =>
  new Intl.NumberFormat("fr-MA", { maximumFractionDigits: 2 }).format(
    Number(n || 0),
  ) + " MAD";
export const num = (n) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(
    Number(n || 0),
  );
export const date = (s, options = { day: "numeric", month: "short" }) =>
  s
    ? new Date(s).toLocaleDateString("fr-FR", {
        ...options,
        timeZone: "Africa/Casablanca",
      })
    : "—";
export const hour = (s) =>
  new Date(s).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Casablanca",
  });
export const ref = (p) => "PV-" + String(p.seq).padStart(4, "0");
export const initials = (s) =>
  (s || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join("")
    .toUpperCase();
export const active = (p) => !FINISHED.includes(p.state);
export const planned = (rows) =>
  rows
    .filter(
      (p) => p.scheduled_at && ["PLANNED", "IN_PROGRESS"].includes(p.state),
    )
    .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
export const sum = (rows, key) =>
  rows.reduce((n, p) => n + Number(p[key] || 0), 0);
export function csv(name, headers, rows) {
  const cell = (v) => {
    let s = String(v ?? "");
    if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const url = URL.createObjectURL(
    new Blob(
      [
        "\ufeff" +
          [headers, ...rows].map((r) => r.map(cell).join(";")).join("\r\n"),
      ],
      { type: "text/csv;charset=utf-8" },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 800);
}
export async function api(path, body, method) {
  const response = await fetch("/api" + path, {
    method: method || (body === undefined ? "GET" : "POST"),
    credentials: "same-origin",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const e = new Error(
      data.error || "Le service est indisponible. Réessayez.",
    );
    e.status = response.status;
    throw e;
  }
  return data;
}
export function go(path) {
  window.location.hash = path;
}
export function actions(p, role) {
  const s = p.state,
    r = role,
    out = [];
  if (r === "ADMIN") {
    if (s.endsWith("_REVIEW")) out.push("confirm", "rejectPayment");
    if (active(p)) out.push("assign");
  }
  if (r === "MANAGER") {
    if (s === "ASSIGNED" && p.kind === "INSTALLATION") out.push("quote");
    if (
      ["TO_PLAN", "REVISIT", "PLANNED"].includes(s) ||
      (s === "ASSIGNED" && p.kind === "MAINTENANCE")
    )
      out.push("plan");
    if (s === "CHECKING") out.push("validate", "correct");
  }
  if (r === "CLIENT") {
    if (s === "QUOTE_SENT") out.push("accept", "decline");
    if (["DEPOSIT_DUE", "BALANCE_DUE"].includes(s)) out.push("pay");
    if (s === "RECEPTION") out.push("receive");
    if (s === "FEEDBACK") out.push("satisfied", "revisit");
  }
  if (r === "TECH") {
    if (s === "PLANNED") out.push("start");
    if (s === "IN_PROGRESS") out.push("finish");
  }
  if (["MANAGER", "TECH"].includes(r) && ["PLANNED", "IN_PROGRESS"].includes(s))
    out.push("order");
  return out;
}
export const ACTIONS = {
  assign: "Affecter un chef de projet",
  quote: "Établir le devis",
  accept: "Accepter le devis",
  decline: "Refuser le devis",
  pay: "Déclarer le virement",
  confirm: "Confirmer le versement",
  rejectPayment: "Signaler un écart",
  plan: "Planifier l’intervention",
  start: "Démarrer les travaux",
  finish: "Déposer le compte rendu",
  validate: "Valider les travaux",
  correct: "Demander une correction",
  receive: "Valider la réception",
  satisfied: "Accepter l’intervention",
  revisit: "Demander une reprise",
  order: "Demander des pièces",
};
export const tone = (s) =>
  ({
    NEW: "sky",
    ASSIGNED: "sky",
    QUOTE_SENT: "violet",
    DEPOSIT_DUE: "amber",
    DEPOSIT_REVIEW: "amber",
    TO_PLAN: "amber",
    PLANNED: "sky",
    IN_PROGRESS: "mint",
    CHECKING: "violet",
    RECEPTION: "violet",
    FEEDBACK: "violet",
    REVISIT: "amber",
    BALANCE_DUE: "amber",
    BALANCE_REVIEW: "amber",
    CLOSED: "green",
    DECLINED: "muted",
  })[s] || "muted";
export const phase = (p) =>
  ({
    NEW: 0,
    ASSIGNED: 1,
    QUOTE_SENT: 1,
    DECLINED: 1,
    DEPOSIT_DUE: 1,
    DEPOSIT_REVIEW: 1,
    TO_PLAN: 2,
    PLANNED: 2,
    IN_PROGRESS: 3,
    REVISIT: 2,
    CHECKING: 3,
    RECEPTION: 3,
    FEEDBACK: 3,
    BALANCE_DUE: 4,
    BALANCE_REVIEW: 4,
    CLOSED: 5,
  })[p.state];

export const siteDay = (value) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Africa/Casablanca",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
