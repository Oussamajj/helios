import React, { useState } from "react";
import {
  KeyRound,
  Sun,
  Users,
  HardHat,
  BriefcaseBusiness,
  Eye,
  EyeOff,
} from "lucide-react";
import { api, ROLES } from "./model";
import { Brand, Field, Err } from "./ui";
const PROFILES = [
  ["ADMIN", Users, "01"],
  ["MANAGER", BriefcaseBusiness, "02"],
  ["TECH", HardHat, "03"],
  ["CLIENT", Sun, "04"],
];
export default function Auth({ demo, onLogin, initialError }) {
  const [mode, setMode] = useState("login"),
    [challenge, setChallenge] = useState(null),
    [error, setError] = useState(initialError || ""),
    [busy, setBusy] = useState(false),
    [show, setShow] = useState(false);
  async function submit(body, quick = false) {
    setBusy(true);
    setError("");
    try {
      if (quick || mode === "login") onLogin(await api("/auth/login", body));
      else if (mode === "register") {
        setChallenge(await api("/auth/register", body));
        setMode("otp");
      } else
        onLogin(
          await api("/auth/verify", {
            ...body,
            challenge: challenge.challenge,
          }),
        );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function change(m) {
    setError("");
    setMode(m);
    setShow(false);
  }
  return (
    <main className="auth">
      <aside className="authphoto">
        <Brand />
        <div className="authcaption">
          <span className="photoeyebrow">
            <span />
            GESTION PHOTOVOLTAÏQUE
          </span>
          <h1>
            Installation et
            <br />
            maintenance solaire<span>.</span>
          </h1>
          <p>
            Déposez une demande, suivez vos chantiers et planifiez les
            interventions de vos équipes.
          </p>
        </div>
      </aside>
      <div className="authpanel">
        <div className="authbox">
          <div className="mobilebrand">
            <Brand />
          </div>
          <span className="sectionkey">
            <KeyRound size={15} /> ESPACE HÉLIOS
          </span>
          <h2>
            {mode === "login"
              ? "Connexion"
              : mode === "register"
                ? "Créer un compte"
                : "Vérifier le téléphone"}
          </h2>
          <p>
            {mode === "login"
              ? "Retrouvez vos dossiers et vos interventions."
              : mode === "register"
                ? "Ouvrez votre espace client pour déposer une demande."
                : "Saisissez le code à six chiffres pour activer votre compte."}
          </p>
          <form
            key={mode}
            onSubmit={(e) => {
              e.preventDefault();
              submit(Object.fromEntries(new FormData(e.currentTarget)));
            }}
            className="authform"
          >
            {mode === "register" && (
              <Field label="Nom complet">
                <input
                  required
                  name="name"
                  autoComplete="name"
                  maxLength={100}
                />
              </Field>
            )}
            {mode !== "otp" ? (
              <>
                <Field label="Téléphone">
                  <input
                    name="phone"
                    required
                    type="tel"
                    placeholder="+212 6 00 00 00 00"
                    autoComplete="tel"
                  />
                </Field>
                <Field label="Mot de passe" controlId="auth-password">
                  <span className="password">
                    <input
                      required
                      name="password"
                      id="auth-password"
                      type={show ? "text" : "password"}
                      minLength={mode === "register" ? 10 : 1}
                      autoComplete={
                        mode === "register"
                          ? "new-password"
                          : "current-password"
                      }
                      placeholder={
                        mode === "register"
                          ? "10 caractères minimum"
                          : "Votre mot de passe"
                      }
                    />
                    <button
                      type="button"
                      aria-label={
                        show
                          ? "Masquer le mot de passe"
                          : "Afficher le mot de passe"
                      }
                      onClick={() => setShow(!show)}
                    >
                      {show ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </span>
                </Field>
              </>
            ) : (
              <>
                <Field label="Code de vérification">
                  <input
                    required
                    name="code"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    autoComplete="one-time-code"
                  />
                </Field>
                {challenge?.demoCode && (
                  <div className="hint">
                    Code de démonstration <strong>{challenge.demoCode}</strong>{" "}
                    · valable 10 minutes
                  </div>
                )}
              </>
            )}
            <Err error={error} />
            <button className="btn primary" disabled={busy}>
              {busy
                ? "Un instant…"
                : mode === "login"
                  ? "Se connecter"
                  : mode === "register"
                    ? "Recevoir mon code"
                    : "Activer mon compte"}
            </button>
          </form>
          <div className="authswitch">
            {mode === "login" ? "Nouveau client ? " : ""}
            <button
              className="textbtn"
              onClick={() => change(mode === "login" ? "register" : "login")}
            >
              {mode === "login" ? "Créer un compte" : "Revenir à la connexion"}
            </button>
          </div>
          {demo && mode === "login" && (
            <div className="demobox">
              <div className="demotitle">
                <span />
                Accès de démonstration
                <span />
              </div>
              <div className="demogrid">
                {PROFILES.map(([role, I, end]) => (
                  <button
                    disabled={busy}
                    key={role}
                    onClick={() =>
                      submit(
                        {
                          phone: "+2126000000" + end,
                          password: "Helios-Demo-2026",
                        },
                        true,
                      )
                    }
                  >
                    <I size={16} />
                    {ROLES[role]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
