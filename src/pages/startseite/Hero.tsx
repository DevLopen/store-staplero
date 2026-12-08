import { CSSProperties, useRef } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { HERO, KOPF } from "@/i18n/startseite.i18n";
import type { CourseLanguage } from "@/types/product.types";
import { ENDONYM, KURS_SPRACHEN } from "@/components/staplero/sprache";
import { useHeroKamera, useHeroSichtbar } from "./bewegung";
import { useHeroCta } from "@/components/staplero/heroCta";

const B = "/img/start/";
const quer = (typ: string) => [1280, 1600, 2000, 2400].map((w) => `${B}hero-quer-${w}.${typ} ${w}w`).join(", ");
const hoch = (typ: string) => [600, 900].map((w) => `${B}hero-hoch-${w}.${typ} ${w}w`).join(", ");
/** Zdjęcie wypełnia wysokość ekranu (object-fit: cover), więc potrzebna szerokość to co najmniej 16/9 wysokości */
const SIZES_QUER = "max(100vw, 177.7vh)";

/** Długie tłumaczenia „Staplerschein in 48h” dostają mniejszy krój, żeby nagłówek miał najwyżej trzy linie (DE: dwie) */
const groesse = (s: string) => (s.length <= 21 ? 1 : s.length <= 25 ? 0.9 : 0.66);

interface Props {
  kurssprache: CourseLanguage;
  onSprache: (s: CourseLanguage) => void;
}

const Wp = ({ x, y }: { x: string; y: string }) => <i className="wp" style={{ "--x": x, "--y": y } as CSSProperties} />;

/**
 * Pierwszy ekran: zdjęcie z kursu (kadr komputer i telefon), H1 z produkcji, mocna linia DGUV,
 * sześć flag z linią „Ihre Kurssprache”, dwa przyciski-taśmy, tabliczka faktów.
 */
const Hero = ({ kurssprache, onSprache }: Props) => {
  const { language, t } = useLanguage();
  const hero = useRef<HTMLElement>(null);
  const cta = useRef<HTMLAnchorElement>(null);
  useHeroKamera(hero);
  useHeroSichtbar(cta);
  const aktion = useRef<HTMLDivElement>(null);
  useHeroCta(aktion);
  const tr = (o: Record<string, string>) => o[language] ?? o.de;
  const unterzeile = t("hero.subheadline");

  return (
    <section className="hero" id="top" ref={hero}>
      {/* Trzy plany: hala (z tyłu, kamera podjeżdża przy przewijaniu), nagłówek (środek), tablica z językami (przód) */}
      <div className="buehne">
        <picture className="hallenbild">
          <source media="(max-width: 860px)" type="image/avif" srcSet={hoch("avif")} sizes="100vw" />
          <source media="(max-width: 860px)" type="image/webp" srcSet={hoch("webp")} sizes="100vw" />
          <source type="image/avif" srcSet={quer("avif")} sizes={SIZES_QUER} />
          <source type="image/webp" srcSet={quer("webp")} sizes={SIZES_QUER} />
          <img data-kamera src={`${B}hero-quer-1600.webp`} alt={tr(HERO.bildAlt)} width={2400} height={1350}
            {...{ fetchpriority: "high" }} decoding="async" />
        </picture>
      </div>

      <div className="hero-text">
        {/* H1: „Staplerschein in 48h” jak w produkcji, bez „STAPLERO” (marka jest w logo i w title; decyzja właściciela 5.12.2026) */}
        <h1 className="h1-produktion" style={{ "--hf": groesse(unterzeile) } as CSSProperties}>
          <span className="w1">{unterzeile}</span>
        </h1>
        <p className="hero-satz"><strong>{tr(HERO.satzStark)}</strong> {tr(HERO.satz)}</p>

        {/* Języki: same flagi, nazwy w HTML dla czytników i wyszukiwarek (runda 16) */}
        <div className="sprachtafel" data-tiefe="-24" id="sprachen" role="radiogroup" aria-labelledby="st-titel" tabIndex={-1}>
          <div className="st-kopf">
            <h2 className="st-titel" id="st-titel">{tr(HERO.sprachen)}</h2>
            <p className="st-fuss">{tr(HERO.kurssprache)} <strong lang={kurssprache} aria-live="polite">{ENDONYM[kurssprache]}</strong></p>
          </div>
          <div className="st-liste">
            {KURS_SPRACHEN.map((s) => (
              <label className="st-opt" title={ENDONYM[s]} key={s}>
                <input type="radio" name="kurssprache" value={s} checked={kurssprache === s} onChange={() => onSprache(s)} />
                <i className={`fl fl-${s}`} aria-hidden="true" />
                <span lang={s}>{ENDONYM[s]}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="hero-aktion" ref={aktion}>
          <Link className="knopf knopf-signal knopf-gross" id="hero-cta" to="/schulungen" ref={cta}>
            {tr(KOPF.termin)}
            <svg className="pfeil" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg>
          </Link>
          <Link className="knopf knopf-glas knopf-gross" to="/firmenschulung-berlin">
            <span className="nur-desktop">{tr(HERO.firmen)}</span><span className="nur-telefon">{tr(HERO.firmenKurz)}</span>
          </Link>
        </div>
      </div>

      {/* Cztery fakty: stała tabliczka w rogu zdjęcia, ten sam ukośny cięcie co belka */}
      <ul className="fakten beleg">
        {HERO.fakten.map(([a, b], i) => (
          <li key={i}><strong>{tr(a)}</strong><span>{tr(b)}</span></li>
        ))}
      </ul>
      <Wp x="21%" y="calc(100% - 96px)" />
      <Wp x="21%" y="100%" />
    </section>
  );
};

export { Wp };
export default Hero;
