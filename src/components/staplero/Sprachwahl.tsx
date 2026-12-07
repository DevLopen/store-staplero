import { useEffect, useRef } from "react";
import type { Language } from "@/i18n/translations";
import { KOPF, fill } from "@/i18n/startseite.i18n";
import { ENDONYM, SEITEN_SPRACHEN } from "./sprache";

interface Props {
  /** kopf = nagłówek na telefonie, leiste = belka na komputerze */
  ort: "kopf" | "leiste";
  sprache: Language;
  offen: boolean;
  setOffen: (auf: boolean) => void;
  onWahl: (l: Language) => void;
}

/** Przycisk z flagą i nazwą języka strony, pod nim lista. Strzałki, Home/End, Esc jak w makiecie (runda 21). */
const Sprachwahl = ({ ort, sprache, offen, setOffen, onWahl }: Props) => {
  const wurzel = useRef<HTMLDivElement>(null);
  const knopf = useRef<HTMLButtonElement>(null);
  const liste = useRef<HTMLUListElement>(null);
  const id = `sw-liste-${ort}`;

  const knoepfe = () => Array.from(liste.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);

  useEffect(() => {
    if (!offen) return;
    const b = knoepfe();
    (b.find((x) => x.getAttribute("aria-pressed") === "true") ?? b[0])?.focus({ preventScroll: true });
    const draussen = (e: MouseEvent) => { if (!wurzel.current?.contains(e.target as Node)) setOffen(false); };
    document.addEventListener("click", draussen);
    return () => document.removeEventListener("click", draussen);
  }, [offen, setOffen]);

  const schliesse = (fokus: boolean) => { setOffen(false); if (fokus) knopf.current?.focus({ preventScroll: true }); };

  return (
    <div
      ref={wurzel}
      className={`sprachwahl sw-${ort}`}
      onBlur={(e) => { if (offen && e.relatedTarget && !wurzel.current?.contains(e.relatedTarget as Node)) setOffen(false); }}
    >
      <button
        ref={knopf}
        className="sw-knopf"
        type="button"
        aria-expanded={offen}
        aria-controls={id}
        aria-label={fill(KOPF.spracheAria[sprache], { name: ENDONYM[sprache] })}
        title={ENDONYM[sprache]}
        onClick={() => setOffen(!offen)}
        onKeyDown={(e) => { if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !offen) { e.preventDefault(); setOffen(true); } }}
      >
        <i className={`sw-fl fl-${sprache}`} aria-hidden="true" />
        <span className="sw-name" lang={sprache}>{ENDONYM[sprache]}</span>
        <svg className="sw-pfeil" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      <ul
        ref={liste}
        className="sw-liste"
        id={id}
        aria-label={KOPF.sprachListe[sprache]}
        hidden={!offen}
        onKeyDown={(e) => {
          const b = knoepfe();
          const i = b.indexOf(document.activeElement as HTMLButtonElement);
          let n = -1;
          if (e.key === "ArrowDown") n = (i + 1) % b.length;
          else if (e.key === "ArrowUp") n = (i - 1 + b.length) % b.length;
          else if (e.key === "Home") n = 0;
          else if (e.key === "End") n = b.length - 1;
          else if (e.key === "Escape") { e.stopPropagation(); schliesse(true); return; }
          if (n > -1) { e.preventDefault(); b[n].focus(); }
        }}
      >
        {SEITEN_SPRACHEN.map((l) => (
          <li key={l}>
            <button type="button" lang={l} aria-pressed={l === sprache} onClick={() => { onWahl(l); schliesse(true); }}>
              <i className={`sw-fl fl-${l}`} aria-hidden="true" />
              {ENDONYM[l]}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default Sprachwahl;
