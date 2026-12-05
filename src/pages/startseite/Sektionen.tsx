import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import type { Language } from "@/i18n/translations";
import { ABLAUF, FAQ, FIRMEN, FRAGEN, INHALTE, KOPF, TEST, THEORIE } from "@/i18n/startseite.i18n";
import { localizeQuestions } from "@/i18n/staplerQuiz.i18n";
import { PAGE_PATH as TEST_PFAD } from "@/seo/staplerQuiz.seo";
import { Wp } from "./Hero";
import { mitLinks } from "./text";

const B = "/img/start/";
type Tx = Record<Language, string>;
const useTr = () => {
  const { language, t } = useLanguage();
  return { tr: (o: Tx) => o[language] ?? o.de, t, language };
};

/** Wskazówka „Seitlich wischen” pod pasmem do przewijania w bok (tylko telefon, znika na końcu pasma) */
export const WischHinweis = ({ band }: { band: React.RefObject<HTMLElement> }) => {
  const { tr } = useTr();
  const [zeigen, setZeigen] = useState(false);
  const [ende, setEnde] = useState(false);
  useEffect(() => {
    const e = band.current;
    if (!e || !matchMedia("(max-width: 860px)").matches) return;
    const pruefe = () => { setZeigen(e.scrollWidth > e.clientWidth + 2); setEnde(e.scrollLeft + e.clientWidth >= e.scrollWidth - 8); };
    pruefe();
    e.addEventListener("scroll", pruefe, { passive: true });
    const ro = "ResizeObserver" in window ? new ResizeObserver(pruefe) : null;
    ro?.observe(e);
    return () => { e.removeEventListener("scroll", pruefe); ro?.disconnect(); };
  }, [band]);
  if (!zeigen) return null;
  return (
    <p className={`wisch-hinweis${ende ? " am-ende" : ""}`} aria-hidden="true">
      {tr(ABLAUF.wischen)}<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
    </p>
  );
};

// ═════════ Theorie online ═════════
export const Theorie = () => {
  const { tr } = useTr();
  return (
    <section className="theorie dunkel" id="theorie">
      <Wp x="21%" y="9%" /><Wp x="27%" y="50%" /><Wp x="38%" y="100%" />
      <figure className="geraete theorie-bild">
        <div className="fenster">
          <div className="fenster-leiste" aria-hidden="true"><i /><i /><i /></div>
          <img src={`${B}kurs-desktop.webp`} srcSet={`${B}kurs-desktop-1024.webp 1024w, ${B}kurs-desktop.webp 2048w`}
            sizes="(max-width: 860px) 1px, 50vw" alt={tr(THEORIE.altDesktop)} width={2048} height={1400} loading="lazy" decoding="async" />
        </div>
        <div className="handy">
          <img src={`${B}kurs-handy.webp`} srcSet={`${B}kurs-handy-400.webp 400w, ${B}kurs-handy.webp 780w`}
            sizes="(max-width: 860px) 40vw, 14vw" alt={tr(THEORIE.altHandy)} width={780} height={1600} loading="lazy" decoding="async" />
        </div>
        <figcaption>{tr(THEORIE.bildText)}</figcaption>
      </figure>
      <div className="theorie-text">
        <h2>{tr(THEORIE.titel)}</h2>
        <p className="gross">{tr(THEORIE.text)}</p>
        <ul className="linien">
          <li>
            <strong>{tr(THEORIE.linien[0][0])}</strong>
            <span>Deutsch, <span lang="en">English</span>, <span lang="pl">Polski</span>, <span lang="uk">Українська</span></span>
          </li>
          {THEORIE.linien.slice(1).map(([a, b], i) => (
            <li key={i}><strong>{tr(a)}</strong><span>{b ? tr(b) : null}</span></li>
          ))}
        </ul>
        <p className="reihe">
          <a className="knopf knopf-hell" href="#kurse">{tr(KOPF.termin)}</a>
          <a className="textlink" href="#test">{tr(THEORIE.testLink)}</a>
        </p>
      </div>
    </section>
  );
};

// ═════════ Fragen aus dem Test (pytania L02, L08, L10, L13 z src/seo/staplerQuiz.seo.ts) ═════════
const TEST_IDS = ["L02", "L08", "L10", "L13"];
export const Test = () => {
  const { tr, language } = useTr();
  const band = useRef<HTMLUListElement>(null);
  const fragen = localizeQuestions(language, TEST_IDS);
  return (
    <section className="test beton" id="test">
      <span id="quiz" className="anker-alt" aria-hidden="true" />
      <Wp x="37.5%" y="0%" /><Wp x="37.5%" y="60%" /><Wp x="30%" y="100%" />
      <div className="test-kopf">
        <h2>{tr(TEST.titel)}</h2>
        <p className="gross">{tr(TEST.text)}</p>
        <p className="reihe"><Link className="knopf knopf-dunkel" to={TEST_PFAD}>{tr(TEST.alle)}</Link></p>
        <p className="klein">{tr(TEST.klein)}</p>
      </div>
      <div className="bogen">
        <ul className="fragen-bogen" ref={band}>
          {fragen.map((f) => {
            const richtig = f.answers.find((a) => a.correct);
            return (
              <li className="frage" key={f.id}>
                <h3 className="f-text">{f.q}</h3>
                <ul className="antworten">
                  {f.answers.map((a, i) => <li key={i} className={a.correct ? "richtig" : undefined}>{a.text}</li>)}
                </ul>
                {richtig && (
                  <details>
                    <summary>{tr(TEST.loesung)}</summary>
                    <p><strong>{tr(TEST.richtig)} {richtig.text}</strong> {richtig.why}</p>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
        <WischHinweis band={band} />
      </div>
    </section>
  );
};

// ═════════ Film „So erklären wir die Praxis” (IMG_1264, zgoda właściciela 5.12.2026) ═════════
const Film = () => {
  const { tr } = useTr();
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [nah, setNah] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [stumm, setStumm] = useState(true);
  const will = useRef(false);
  const sichtbar = useRef(false);

  useEffect(() => {
    const f = box.current, v = video.current;
    if (!f || !v) return;
    const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const telefon = matchMedia("(max-width: 860px)").matches;
    // Komputer: start bez dźwięku po wejściu w widok. Telefon (transfer danych) i ograniczony ruch: dopiero po kliknięciu.
    will.current = !ruhig && !telefon;
    const lauf = () => {
      if (sichtbar.current && will.current) { v.play().catch(() => {}); } else v.pause();
    };
    if (!("IntersectionObserver" in window)) { setNah(true); return; }
    // Plakat i plik ładują się dopiero blisko widoku
    const nahe = new IntersectionObserver((e) => { if (e[0].isIntersecting) { setNah(true); nahe.disconnect(); } }, { rootMargin: "600px 0px" });
    const io = new IntersectionObserver((e) => {
      sichtbar.current = e[0].isIntersecting && e[0].intersectionRatio >= 0.5;
      if (!sichtbar.current) { v.muted = true; setStumm(true); }
      lauf();
    }, { threshold: [0, 0.5, 1] });
    nahe.observe(f); io.observe(f);
    const spiel = () => setLaeuft(true), pause = () => setLaeuft(false);
    v.addEventListener("play", spiel); v.addEventListener("pause", pause);
    return () => { nahe.disconnect(); io.disconnect(); v.removeEventListener("play", spiel); v.removeEventListener("pause", pause); };
  }, []);

  const spielen = () => {
    const v = video.current; if (!v) return;
    will.current = v.paused; sichtbar.current = true;
    if (v.paused) v.play().catch(() => {}); else v.pause();
  };
  const ton = () => {
    const v = video.current; if (!v) return;
    v.muted = !v.muted; setStumm(v.muted);
    if (!v.muted && v.paused) { will.current = true; v.play().catch(() => {}); }
  };

  return (
    <div className="praxisfilm">
      <div className="pf-text">
        <h3>{tr(ABLAUF.filmT)}</h3>
        <p>{tr(ABLAUF.film)}</p>
        <p>{tr(ABLAUF.filmInhalt)}</p>
      </div>
      {/* Dwa plany: z tyłu zdjęcie z tego samego dnia praktyki (IMG_1269), z przodu film w pionie */}
      <div className="pf-buehne">
        <figure className="pf-foto duo">
          <img src={`${B}echt-ausbilder-gruppe-1200.webp`} srcSet={`${B}echt-ausbilder-gruppe-640.webp 640w, ${B}echt-ausbilder-gruppe-1200.webp 1200w`}
            sizes="(max-width: 860px) 92vw, 38vw" alt={tr(ABLAUF.fotoAlt)} width={1200} height={900} loading="lazy" decoding="async" />
          <figcaption>{tr(ABLAUF.fotoText)}</figcaption>
        </figure>
      <div className="film" ref={box}>
        <video ref={video} muted loop playsInline preload="none" poster={nah ? `${B}film-ausbilder-poster.webp` : undefined}
          width={480} height={854} aria-label={tr(ABLAUF.filmAria)}>
          {nah && <source src={`${B}film-ausbilder.mp4`} type="video/mp4" />}
          {nah && <source src={`${B}film-ausbilder.webm`} type="video/webm" />}
        </video>
        <div className="film-knoepfe">
          <button className="film-spiel" type="button" onClick={spielen}>{laeuft ? tr(ABLAUF.anhalten) : tr(ABLAUF.abspielen)}</button>
          <button className="film-ton" type="button" aria-pressed={!stumm} onClick={ton}>{stumm ? tr(ABLAUF.tonAn) : tr(ABLAUF.tonAus)}</button>
        </div>
      </div>
      </div>
    </div>
  );
};

// ═════════ Ablauf ═════════
export const Ablauf = () => {
  const { tr } = useTr();
  const band = useRef<HTMLDivElement>(null);
  const [telefon, setTelefon] = useState(false);
  useEffect(() => { setTelefon(matchMedia("(max-width: 860px)").matches); }, []);
  return (
    <section className="ablauf papier" id="ablauf">
      <div className="tage">
        <div className="tage-kopf">
          <h2>{tr(ABLAUF.titel)}</h2>
          <p>{tr(ABLAUF.text)}</p>
        </div>
        <div className="tag tag-1">
          <figure className="duo tag-bild">
            <img src={`${B}sala.webp`} srcSet={`${B}sala-640.webp 640w, ${B}sala.webp 1013w`} sizes="(max-width: 860px) 1px, 45vw"
              alt={tr(ABLAUF.altSala)} width={1013} height={779} loading="lazy" decoding="async" />
            <Wp x="50%" y="50%" />
          </figure>
          <div className="tag-text">
            <h3>{tr(ABLAUF.tag1T)}</h3>
            <p>{tr(ABLAUF.tag1)}</p>
          </div>
          <i className="wp wp-frei" />
        </div>
        <div className="tag tag-2">
          <figure className="praxis-band" {...(telefon ? { tabIndex: 0 } : {})}
            aria-label={telefon ? tr(ABLAUF.band) : tr(ABLAUF.bandDesktop)}
            onKeyDown={(e) => {
              if (!telefon || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
              e.preventDefault();
              const b = band.current; if (!b) return;
              const img = Array.from(b.querySelectorAll("img")).find((i) => i.offsetParent !== null);
              const w = img ? img.offsetWidth + 12 : b.clientWidth * 0.8;
              const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
              b.scrollBy({ left: e.key === "ArrowRight" ? w : -w, behavior: ruhig ? "auto" : "smooth" });
            }}>
            <div className="band" ref={band}>
              <img className="nur-telefon" src={`${B}sala-640.webp`} alt={tr(ABLAUF.altSala)} width={640} height={492} loading="lazy" decoding="async" />
              <img src={`${B}echt-praxis-rueckblick.webp`} srcSet={`${B}echt-praxis-rueckblick-640.webp 640w, ${B}echt-praxis-rueckblick.webp 1200w`}
                sizes="(max-width: 860px) 80vw, 25vw" alt={tr(ABLAUF.altParcours)} width={1200} height={900} loading="lazy" decoding="async" />
              <img src={`${B}echt-fahrersicht.webp`} srcSet={`${B}echt-fahrersicht-640.webp 640w, ${B}echt-fahrersicht.webp 1200w`}
                sizes="(max-width: 860px) 80vw, 25vw" alt={tr(ABLAUF.altFahrer)} width={1200} height={900} loading="lazy" decoding="async" />
            </div>
            <Wp x="50%" y="50%" />
          </figure>
          <WischHinweis band={band} />
          <div className="tag-text">
            <h3>{tr(ABLAUF.tag2T)}</h3>
            <p>{tr(ABLAUF.tag2)}</p>
            <p className="klein">{tr(ABLAUF.mitbringen)}</p>
          </div>
        </div>
      </div>

      <Film />

      <div className="schein">
        <Wp x="34%" y="50%" />
        <svg className="stempel" viewBox="0 0 200 200" role="img" aria-label={tr(ABLAUF.stempel)}>
          <defs><path id="st-kreis" d="M100 100m-74 0a74 74 0 1 1 148 0a74 74 0 1 1-148 0" /></defs>
          <circle cx="100" cy="100" r="96" fill="none" stroke="currentColor" strokeWidth="5" />
          <circle cx="100" cy="100" r="56" fill="none" stroke="currentColor" strokeWidth="2.5" />
          <text fontSize="19.5" fontWeight="600" letterSpacing="1.6"><textPath href="#st-kreis" textLength="455">DGUV VORSCHRIFT 68 · GRUNDSATZ 308-001 ·</textPath></text>
          <text x="100" y="94" textAnchor="middle" fontSize="27" className="st-gross">{tr(ABLAUF.stempelGross)}</text>
          <text x="100" y="122" textAnchor="middle" fontSize="19" fontWeight="600">{tr(ABLAUF.stempelText)}</text>
        </svg>
        <div>
          <h3>{tr(ABLAUF.scheinT)}</h3>
          <p>{tr(ABLAUF.schein)}</p>
        </div>
        <a className="knopf knopf-dunkel" href="#kurse">{tr(KOPF.termin)}</a>
      </div>
      <Wp x="60%" y="100%" />
    </section>
  );
};

// ═════════ Leistungen und Ausbildungsinhalte (nagłówki i teksty z produkcji, klucze services.* i curriculum.*) ═════════
const PUNKT = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);
export const Inhalte = () => {
  const { tr, t } = useTr();
  return (
    <section className="inhalte beton" id="inhalte">
      <span id="features" className="anker-alt" aria-hidden="true" />
      <Wp x="60%" y="0%" /><Wp x="47%" y="50%" /><Wp x="58%" y="100%" />
      <div className="inh-leistungen">
        <h2>{t("services.title")} {t("services.titleHighlight")}</h2>
        <p className="gross">{PUNKT(t("services.subtitle"))}</p>
        <ul className="inh-vier">
          {(["onlineTheory", "presenceTheory", "practicalTraining", "annualBriefing"] as const).map((k) => (
            <li key={k}><h3>{t(`services.${k}`)}</h3><p>{PUNKT(t(`services.${k}Desc`))}</p></li>
          ))}
        </ul>
      </div>
      <div className="inh-themen blatt">
        <h2>{t("curriculum.title")}</h2>
        <p>{t("curriculum.subtitle")} {tr(INHALTE.dauer)}</p>
        <details className="mehr" open data-telefon-zu="">
          <summary>{tr(INHALTE.mehr)}</summary>
          <ul className="inh-liste">
            {[1, 2, 3, 4, 5, 6, 7].map((i) => <li key={i}><h3>{t(`curriculum.item${i}`)}</h3></li>)}
          </ul>
        </details>
      </div>
    </section>
  );
};

// ═════════ Firmen ═════════
export const Firmen = () => {
  const { tr } = useTr();
  return (
    <section className="firmen dunkel" id="firmen">
      <span id="b2b" className="anker-alt" aria-hidden="true" />
      <Wp x="26%" y="50%" /><Wp x="26%" y="100%" />
      <figure className="duo duo-dunkel firmen-bild">
        <img src={`${B}gruppe.webp`} alt={tr(FIRMEN.alt)} width={683} height={512} loading="lazy" decoding="async" />
      </figure>
      <div className="firmen-text">
        <h2>{tr(FIRMEN.titel)}</h2>
        <p className="gross">{tr(FIRMEN.text)}</p>
        <details className="mehr" open data-telefon-zu="">
          <summary>{tr(FIRMEN.mehr)}</summary>
          <ul className="linien">
            {FIRMEN.linien.map(([a, b], i) => <li key={i}><strong>{tr(a)}</strong><span>{tr(b)}</span></li>)}
          </ul>
        </details>
        <p className="reihe">
          <a className="knopf knopf-hell" href="#kontakt">{tr(FIRMEN.angebot)}</a>
          <Link className="textlink" to="/firmenschulung-berlin">{tr(FIRMEN.details)}</Link>
        </p>
      </div>
    </section>
  );
};

// ═════════ Häufige Fragen und Bewertung ═════════
export const Fragen = () => {
  const { tr } = useTr();
  const erste = FAQ.slice(0, 5), weitere = FAQ.slice(5);
  return (
    <section className="fragen papier" id="fragen">
      <Wp x="30%" y="50%" /><Wp x="47%" y="100%" />
      <div className="fragen-liste blatt">
        {erste.map((q, i) => (
          <details key={i} open={i === 0}>
            <summary>{tr(q.f)}</summary>
            <p>{mitLinks(tr(q.a))}</p>
          </details>
        ))}
        <details className="mehr-fragen">
          <summary>{tr(FRAGEN.weitere)}</summary>
          <div>
            {weitere.map((q, i) => (
              <details key={i}>
                <summary>{tr(q.f)}</summary>
                <p>{mitLinks(tr(q.a))}</p>
              </details>
            ))}
          </div>
        </details>
      </div>
      <div className="fragen-kopf">
        <h2>{tr(FRAGEN.titel)}</h2>
        <p className="google">
          <span className="sterne" role="img" aria-label={tr(FRAGEN.sterne)}>
            <svg viewBox="0 0 120 24" aria-hidden="true">
              <path id="stern" d="M12 2.5l2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6L2.5 9.5l6.6-.8z" />
              <use href="#stern" x="24" /><use href="#stern" x="48" /><use href="#stern" x="72" /><use href="#stern" x="96" />
            </svg>
          </span>
          <strong>5,0</strong> {tr(FRAGEN.beiGoogle)}
        </p>
        <p><a className="textlink" href="https://share.google/jEXeXAffDcGwnq8Qj" target="_blank" rel="noopener noreferrer">{tr(FRAGEN.bewertungen)}</a></p>
      </div>
    </section>
  );
};
