import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { ENDONYM } from "@/components/staplero/sprache";
import type { CourseLanguage } from "@/types/product.types";
import { GOOGLE_PROFIL, OPINIE, type GoogleBewertung, type OpinieSprache } from "@/data/opinieGoogle";
import { BEWERTUNGEN as T, FRAGEN, KOPF, fill } from "@/i18n/startseite.i18n";
import { Wp } from "./Hero";
import "@/styles/staplero/bewertungen.css";

const SCHRITT = 6;  // „Weitere Bewertungen anzeigen”
/** Widoczne od razu: komputer 6 (dwa rzędy w trzech kolumnach), telefon 3 */
const start = () => (typeof matchMedia !== "undefined" && matchMedia("(max-width: 860px)").matches ? 3 : 6);
const LANG = 150;   // od tylu znaków tekst dostaje skrót; „Weiterlesen” tylko, gdy skrót naprawdę coś ukrywa

const NAME: Partial<Record<OpinieSprache, string>> = { ...ENDONYM };
/** Z ostatnich 12 miesięcy (Google pisze „rok temu” dopiero od ok. 12 miesięcy) */
const neu = (o: GoogleBewertung) => !/rok|lat/.test(o.relativ);

/**
 * Opinie z Google bez zewnętrznego widżetu: ocena na taśmie, informacja z §5b UWG o wyborze i braku weryfikacji,
 * opinie jak w Google (autor, gwiazdki, tekst w 4 wierszach) w kolumnach o nierównej wysokości.
 * Kolejność: najpierw opinie z ostatnich 12 miesięcy (wybrany język na górze), potem starsze (wybrany język na górze).
 * Bez dat: Google podaje tylko daty względne. Wszystkie opinie są w DOM od początku (ukryte atrybutem hidden).
 */
const Bewertungen = ({ kurssprache }: { kurssprache: CourseLanguage }) => {
  const { language } = useLanguage();
  const tr = (o: Record<string, string>) => o[language] ?? o.de;

  // Język „własny”: język kursu, jeśli są w nim opinie, inaczej język strony
  const eigene: OpinieSprache = OPINIE.some((o) => o.sprache === kurssprache) ? kurssprache : language;
  const anzahlEigene = OPINIE.filter((o) => o.sprache === eigene).length;
  const liste = useMemo(() => {
    const e = (o: GoogleBewertung) => o.sprache === eigene;
    const n = OPINIE.filter(neu), a = OPINIE.filter((o) => !neu(o));
    return [...n.filter(e), ...n.filter((o) => !e(o)), ...a.filter(e), ...a.filter((o) => !e(o))];
  }, [eigene]);
  // Tryb „tylko mój język”: opinie w tym języku od najnowszej
  const nurListe = useMemo(() => OPINIE.filter((o) => o.sprache === eigene), [eigene]);

  const [nurEigene, setNurEigene] = useState(false);
  const [sichtbar, setSichtbar] = useState(start);
  const [offen, setOffen] = useState<Set<string>>(() => new Set());
  const fokus = useRef<number | null>(null);
  const eintraege = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => { setNurEigene(false); setSichtbar(start()); setOffen(new Set()); }, [eigene]);

  const aktuell = nurEigene ? nurListe : liste;
  const grenze = Math.min(sichtbar, aktuell.length);

  // Które skrócone teksty naprawdę się nie mieszczą (zależy od szerokości ekranu).
  // Gdy skrót ucina tylko ułamek wiersza (zaokrąglenia), tekst stoi w całości (frei).
  const [ueberlauf, setUeberlauf] = useState<Set<string>>(() => new Set());
  const [frei, setFrei] = useState<Set<string>>(() => new Set());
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
      const n = new Set<string>(), f: string[] = [];
      eintraege.current.forEach((li) => {
        const p = li && !li.hidden ? li.querySelector<HTMLElement>(".bw-kurz p") : null;
        if (!p || !li) return;
        const k = li.dataset.k as string;
        const rest = p.scrollHeight - p.clientHeight, zeile = parseFloat(getComputedStyle(p).lineHeight) || 24;
        if (rest > zeile * 0.5) n.add(k); else if (rest > 2) f.push(k);
      });
      setUeberlauf((alt) => (alt.size === n.size && [...n].every((k) => alt.has(k)) ? alt : n));
      if (f.length) setFrei((alt) => (f.every((k) => alt.has(k)) ? alt : new Set([...alt, ...f])));
    };
    miss();
    document.fonts?.ready.then(miss);
  }, [nah, grenze, aktuell, offen, frei]);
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
  const umschalten = (k: string) => setOffen((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  return (
    <section className="bewertungen beton" id="bewertungen" aria-labelledby="bw-titel" ref={sektion}>
      <span id="reviews" className="anker-alt" aria-hidden="true" />
      <Wp x="48%" y="0%" /><Wp x="48%" y="30%" /><Wp x="30%" y="100%" />
      <h2 id="bw-titel" className="bw-titel">{tr(T.titel)}</h2>

      <div className="bw-info">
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
        <p className="bw-hinweis">{fill(tr(T.hinweis), { n: GOOGLE_PROFIL.anzahl })}</p>
        {anzahlEigene > 0 && (
          <div className="bw-wahl" role="group" aria-label={tr(T.sprachwahl)}>
            <button type="button" aria-pressed={!nurEigene} onClick={() => waehle(false)}>{tr(T.alle)}</button>
            <button type="button" aria-pressed={nurEigene} onClick={() => waehle(true)}><span lang={eigene}>{NAME[eigene] ?? eigene}</span></button>
          </div>
        )}
      </div>

      <div className="bw-blatt blatt">
        <ul className="bw-liste" aria-label={tr(T.liste)}>
          {aktuell.map((o, i) => {
            const k = `${o.autor}-${o.monat}`;
            const lang = o.text.length > LANG;
            const auf = offen.has(k);
            return (
              <li key={k} data-k={k} hidden={i >= grenze} tabIndex={-1} ref={(el) => { eintraege.current[i] = el; }}>
                <p className="bw-wer">
                  <span className="bw-autor">{o.autor}</span>
                  {o.sprache !== language && NAME[o.sprache] && <span lang={o.sprache}>{NAME[o.sprache]}</span>}
                </p>
                <p className="bw-quelle"><span className="bw-mini" aria-hidden="true" /><span>{tr(T.quelle)}</span></p>
                <blockquote lang={o.sprache} id={`bw-text-${i}`} className={lang && !auf && !frei.has(k) ? "bw-kurz" : undefined}>
                  <p>{o.text}</p>
                </blockquote>
                {(auf || ueberlauf.has(k)) && (
                  <button type="button" className="bw-weiter" aria-expanded={auf} aria-controls={`bw-text-${i}`} onClick={() => umschalten(k)}>
                    {auf ? tr(T.weniger) : tr(T.weiter)}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <p className="bw-blatt-fuss">
          {grenze < aktuell.length && <button type="button" className="bw-mehr" onClick={mehr}>{tr(T.mehr)}</button>}
          <a className="textlink" href={GOOGLE_PROFIL.url} target="_blank" rel="noopener noreferrer">{tr(T.google)}</a>
        </p>
      </div>

      <p className="bw-cta"><Link className="knopf knopf-dunkel" to="/schulungen">{tr(KOPF.termin)}</Link></p>
    </section>
  );
};

export default Bewertungen;
