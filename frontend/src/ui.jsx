import React, { useEffect, useRef, useId } from "react";
import { Wrench, X, Inbox, Sun, AlertCircle } from "lucide-react";
import { STATES, tone } from "./model";
export function Brand() {
  return (
    <span className="brand">
      <img src="/mark.svg" alt="" />
      Hélios<span className="branddot">.</span>
    </span>
  );
}
export function TypeIcon({ kind, small = false }) {
  let I = kind === "INSTALLATION" ? Sun : Wrench;
  return (
    <span
      className={
        "typeicon " +
        (kind === "INSTALLATION" ? "solar" : "repair") +
        (small ? " small" : "")
      }
    >
      <I size={small ? 16 : 19} />
    </span>
  );
}
export function Pill({ state }) {
  return (
    <span className={"pill " + tone(state)}>
      <i />
      {STATES[state] || state}
    </span>
  );
}
export function Empty({ title = "Aucun résultat", children }) {
  return (
    <div className="empty">
      <Inbox size={25} />
      <strong>{title}</strong>
      {children && <span>{children}</span>}
    </div>
  );
}
export function Field({ label, children, wide = false, controlId }) {
  const generatedId = useId();
  const id = controlId || generatedId;
  return (
    <div className={"field" + (wide ? " wide" : "")}>
      <label htmlFor={id}>{label}</label>
      {controlId ? children : React.cloneElement(children, { id })}
    </div>
  );
}
export function Err({ error }) {
  return error ? (
    <div role="alert" className="error">
      <AlertCircle size={17} />
      {error}
    </div>
  ) : null;
}
export function Modal({ title, children, close }) {
  const ref = useRef(),
    closer = useRef(close),
    id = useId();
  closer.current = close;
  useEffect(() => {
    const previous = document.activeElement,
      body = document.body,
      prior = body.style.overflow;
    body.style.overflow = "hidden";
    const focusables = () =>
      Array.from(
        ref.current.querySelectorAll(
          'button,input,select,textarea,[tabindex="0"]',
        ),
      ).filter((el) => !el.disabled && el.offsetParent !== null);
    const first = ref.current.querySelector(
      "input:not([type=checkbox]),select,textarea",
    );
    (first || focusables()[0])?.focus();
    function key(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        closer.current();
      }
      if (e.key === "Tab") {
        let list = focusables(),
          first = list[0],
          last = list.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          last?.focus();
          e.preventDefault();
        } else if (!e.shiftKey && document.activeElement === last) {
          first?.focus();
          e.preventDefault();
        }
      }
    }
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      body.style.overflow = prior;
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section
        className="modal"
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
      >
        <div className="modalhead">
          <h2 id={id}>{title}</h2>
          <button
            type="button"
            className="iconbtn"
            aria-label="Fermer"
            onClick={close}
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
export function Segments({ items, value, set }) {
  return (
    <div className="segments">
      {items.map(([k, v]) => (
        <button
          type="button"
          className={k === value ? "selected" : ""}
          key={k}
          onClick={() => set(k)}
          aria-pressed={k === value}
        >
          {v}
        </button>
      ))}
    </div>
  );
}
export function Head({ title, sub, action }) {
  return (
    <div className="pagehead">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {action}
    </div>
  );
}
