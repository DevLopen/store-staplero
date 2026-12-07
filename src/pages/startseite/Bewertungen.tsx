import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { ENDONYM } from "@/components/staplero/sprache";
import type { CourseLanguage } from "@/types/product.types";
import { GOOGLE_PROFIL, OPINIE, type OpinieSprache } from "@/data/opinieGoogle";
import { BEWERTUNGEN as T, FRAGEN, KOPF, fill } from "@/i18n/startseite.i18n";
import { Wp } from "./Hero";
import "@/styles/staplero/bewertungen.css";

const START = 4;    // widoczne od razu (telefon: 3)
const SCHRITT = 6;  // „Weitere Bewertungen anzeigen”
const start = () => (typeof matchMedia !== "undefined" && matchMedia("(max-width: 860px)").matches ? 3 : START);
const LANG = 200;   // od tylu znaków tekst dostaje skrót; „Weiterlesen” tylko, gdy skrót naprawdę coś ukrywa

const NAME: Partial<Record<OpinieSprache, string>> = { ...ENDONYM };

/**
 * Opinie z Google bez zewnętrznego widżetu: ocena na taśmie, informacja z §5b UWG, opinie w języku strony
 * lub kursu na górze, przełącznik „wszystkie języki”, „mehr anzeigen” zamiast karuzeli.
 * Wszystkie opinie są w DOM od początku (ukryte atrybutem hidden), żeby robot widział pełną treść.
 */
const Bewertungen = ({ kurssprache }: { kurssprache: CourseLanguage }) => {
  const { language } = useLanguage();
  const tr = (o: Record<string, string>) => o[language] ?? o.de;

  // Język „własny”: język kursu, jeśli są w nim opinie, inaczej język strony
  const eigene: OpinieSprache = OPINIE.some((o) => o.sprache === kurssprache) ? kurssprache : language;
  const anzahlEigene = OPINIE.filter((o) => o.sprache === eigene).length;
  const liste = useMemo(
    () => [...OPINIE.filter((o) => o.sprache === eigene), ...OPINIE.filter((o) => o.sprache !== eigene)],
    [eigene],
  );

  const [nurEigene, setNurEigene] = useState(anzahlEigene >= 3);
  const [sichtbar, setSichtbar] = useState(start);
  const [offen, setOffen] = useState<Set<number>>(() => new Set());
  const fokus = useRef<number | null>(null);
  const eintraege = useRef<(HTMLLIElement | null)[]>([]);

  // Zmiana języka strony lub kursu: wybór wraca do stanu początkowego
  useEffect(() => { setNurEigene(anzahlEigene >= 3); setSichtbar(start()); setOffen(new Set()); }, [eigene, anzahlEigene]);

  const grenze = nurEigene ? Math.min(sichtbar, anzahlEigene) : sichtbar;
  const gesamt = nurEigene ? anzahlEigene : liste.length;

  // Które skrócone teksty naprawdę się nie mieszczą (zależy od szerokości ekranu).
  // Gdy skrót chowa najwyżej dwa wiersze, tekst stoi w całości (frei), bez „Weiterlesen” dla jednego słowa.
  const [ueberlauf, setUeberlauf] = useState<Set<number>>(() => new Set());
  const [frei, setFrei] = useState<Set<number>>(() => new Set());
  // Pomiar dopiero, gdy sekcja jest blisko widoku (nie obciąża ładowania strony)
  const sektion = useRef<HTMLElement>(null);
  const [nah, setNah] = useState(false);
  useEffect(() => {
    const e = sektion.current;
    if (!e || !("IntersectionObserver" in window)) { setNah(true); return; }
    const io = new IntersectionObserver((x) => { if (x[0].isIntersecting) { setNah(true); io.disconnect(); } }, { rootMargin: "600px 0px" });
    io.observe(e);
    return () => io.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (!nah) return;
    const miss = () => {
      const n = new Set<number>(), f: number[] = [];
      eintraege.current.forEach((li, i) => {
        const p = li && !li.hidden ? li.querySelector<HTMLElement>(".bw-kurz p") : null;
        if (!p) return;
        const rest = p.scrollHeight - p.clientHeight, zeile = parseFloat(getComputedStyle(p).lineHeight) || 26;
        if (rest > zeile * 2.2) n.add(i); else if (rest > 2) f.push(i);
      });
      setUeberlauf((alt) => (alt.size === n.size && [...n].every((i) => alt.has(i)) ? alt : n));
      if (f.length) setFrei((alt) => (f.every((i) => alt.has(i)) ? alt : new Set([...alt, ...f])));
    };
    miss();
    document.fonts?.ready.then(miss);
  }, [nah, grenze, liste, offen, frei]);
  useEffect(() => {
    let breite = innerWidth;
    const neu = () => { if (innerWidth !== breite) { breite = innerWidth; setFrei(new Set()); } };
    addEventListener("resize", neu);
    return () => removeEventListener("resize", neu);
  }, []);

  useEffect(() => {
    if (fokus.current === null) return;
    eintraege.current[fokus.current]?.focus();
    fokus.current = null;
  }, [grenze]);

  const mehr = () => { fokus.current = grenze; setSichtbar(grenze + SCHRITT); };
  const waehle = (nur: boolean) => { setNurEigene(nur); setSichtbar(start()); };
  const umschalten = (i: number) => setOffen((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });

  return (
    <section className="bewertungen beton" id="bewertungen" aria-labelledby="bw-titel" ref={sektion}>
      <span id="reviews" className="anker-alt" aria-hidden="true" />
      <Wp x="40%" y="0%" /><Wp x="39%" y="50%" /><Wp x="30%" y="100%" />
      <div className="bw-kopf">
        <h2 id="bw-titel">{tr(T.titel)}</h2>
        <p className="bw-band">
          <span className="bw-sterne" role="img" aria-label={tr(FRAGEN.sterne)}>
            <svg viewBox="0 0 120 24" aria-hidden="true">
              <path id="bw-stern" d="M12 2.5l2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6L2.5 9.5l6.6-.8z" />
              <use href="#bw-stern" x="24" /><use href="#bw-stern" x="48" /><use href="#bw-stern" x="72" /><use href="#bw-stern" x="96" />
            </svg>
          </span>
          <strong>{GOOGLE_PROFIL.bewertung}</strong>
          <span className="bw-anzahl">{fill(tr(T.anzahl), { n: GOOGLE_PROFIL.anzahl })}</span>
        </p>
        <p className="bw-hinweis">{tr(T.hinweis)}</p>
        {anzahlEigene > 0 && (
          <div className="bw-wahl" role="group" aria-label={tr(T.sprachwahl)}>
            <button type="button" aria-pressed={nurEigene} onClick={() => waehle(true)}>
              <span lang={eigene}>{NAME[eigene] ?? eigene}</span><span className="bw-zahl">{anzahlEigene}</span>
            </button>
            <button type="button" aria-pressed={!nurEigene} onClick={() => waehle(false)}>
              {tr(T.alle)}<span className="bw-zahl">{liste.length}</span>
            </button>
          </div>
        )}
      </div>

      <div className="bw-blatt blatt">
        <ul className="bw-liste" aria-label={tr(T.liste)}>
          {liste.map((o, i) => {
            const lang = o.text.length > LANG;
            const auf = offen.has(i);
            return (
              <li key={`${o.autor}-${o.monat}`} hidden={i >= grenze} tabIndex={-1}
                ref={(el) => { eintraege.current[i] = el; }}>
                <figure>
                  <blockquote lang={o.sprache} id={`bw-text-${i}`} className={lang && !auf && !frei.has(i) ? "bw-kurz" : undefined}>
                    <p>{o.text}</p>
                  </blockquote>
                  <figcaption>
                    <span className="bw-autor">{o.autor}</span>
                    <span>{o.monat.slice(0, 4)}</span>
                    {o.sprache !== language && NAME[o.sprache] && <span lang={o.sprache}>{NAME[o.sprache]}</span>}
                  </figcaption>
                </figure>
                {(auf || ueberlauf.has(i)) && (
                  <button type="button" className="bw-weiter" aria-expanded={auf} aria-controls={`bw-text-${i}`} onClick={() => umschalten(i)}>
                    {auf ? tr(T.weniger) : tr(T.weiter)}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {grenze < gesamt && (
          <button type="button" className="bw-mehr" onClick={mehr}>{tr(T.mehr)}</button>
        )}
      </div>

      <p className="bw-fuss reihe">
        <a className="knopf knopf-dunkel" href="#kurse">{tr(KOPF.termin)}</a>
        <a className="textlink" href={GOOGLE_PROFIL.url} target="_blank" rel="noopener noreferrer">{tr(T.google)}</a>
      </p>
    </section>
  );
};

export default Bewertungen;
