import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { KOPF } from "@/i18n/startseite.i18n";
import logo from "@/assets/staplero/img/logo.svg";
import Sprachwahl from "./Sprachwahl";
import NachOben from "./NachOben";
import MenueKurse, { KURSE_QUERY } from "./MenueKurse";
import { useQueryClient } from "@tanstack/react-query";
import { useKurssprache } from "./sprache";
import "@/styles/staplero/makieta.css";
import "@/styles/staplero/anpassungen.css";

export interface KopfProps {
  /** start = strona główna (linki do sekcji na tej stronie), seite = pozostałe strony, kasse = kasa (bez dolnej belki na telefonie) */
  variante?: "start" | "seite" | "kasse";
  /** Odcinek „Termin wählen” w belce, domyślnie lista kursów /schulungen (także na stronie głównej). false = strona ma własny przycisk zakupu. */
  cta?: false | { href: string; label?: string };
  // Dawne propsy Navbar (stare strony je przekazują, źródłem prawdy jest AuthContext)
  isLoggedIn?: boolean;
  isAdmin?: boolean;
  onLogout?: () => void;
}

const TEL = "+4916092490070";
const TEL_ANZEIGE = "+49 160 92490070";

const IconPerson = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" /></svg>
);
const IconTelefon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3h3l1.5 4.2-2 1.6a12 12 0 0 0 6.1 6.1l1.6-2 4.2 1.5v3A2.6 2.6 0 0 1 18.4 20 15.4 15.4 0 0 1 4 5.6A2.6 2.6 0 0 1 6.6 3Z" /></svg>
);
const Pfeil = () => (
  <svg className="tl-pfeil" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
);

/**
 * Belka-taśma z ukośnym cięciem, menu-tablica i nagłówek na telefonie (makieta 2026-12-04, rundy 10-13 i 21).
 * Komputer: logo w lewym górnym rogu, z prawej taśma: język, telefon, Anmelden, Termin wählen, Menü.
 * Telefon (do 860 px): u góry logo, język, konto i menu; na dole belka pod kciukiem: Menü, Anrufen, Termin wählen.
 * Na stronach z przyciskami w pierwszym ekranie belka wjeżdża dopiero po przewinięciu poniżej nich (useHeroCta),
 * wcześniej menu jest w górnym nagłówku (właściciel, 8.12.2026). Otwarte menu zajmuje cały ekran nad belką.
 */
const Kopf = ({ variante = "seite", cta, isLoggedIn: propLoggedIn, isAdmin: propAdmin, onLogout }: KopfProps) => {
  const { language, waehleSeite } = useKurssprache();
  const auth = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const angemeldet = auth.isLoggedIn ?? propLoggedIn ?? false;
  const admin = auth.isAdmin ?? propAdmin ?? false;
  const t = (o: Record<string, string>) => o[language] ?? o.de;

  const [menue, setMenue] = useState(false);
  // Lista kursów w menu: dane i miniatury dopiero po pierwszym otwarciu (albo gdy palec lub kursor jest już na przycisku)
  const [warOffen, setWarOffen] = useState(false);
  const queryClient = useQueryClient();
  const vorladen = useCallback(() => { queryClient.prefetchQuery(KURSE_QUERY); }, [queryClient]);
  const [swOffen, setSwOffen] = useState<"kopf" | "leiste" | null>(null);
  const menueKnopf = useRef<HTMLButtonElement>(null);
  const kopfKnopf = useRef<HTMLButtonElement>(null);
  const oeffner = useRef<HTMLButtonElement | null>(null);
  const tafel = useRef<HTMLElement>(null);

  // Na stronie głównej linki do sekcji działają w miejscu, z innych stron prowadzą na „/#sekcja”
  const sektion = (id: string) => (variante === "start" ? `#${id}` : `/#${id}`);
  const ctaZiel = cta === false ? null : cta ?? { href: "/schulungen" };

  const oeffneMenue = useCallback((auf: boolean, fokusZurueck: boolean) => {
    setMenue(auf);
    if (auf) { setSwOffen(null); setWarOffen(true); }
    // Fokus wraca na przycisk, który otworzył menu (belka albo nagłówek), a gdy jest schowany, na inny widoczny
    if (!auf && fokusZurueck) {
      const sichtbar = (k: HTMLElement | null) => !!k && k.offsetParent !== null && getComputedStyle(k).visibility !== "hidden";
      const knopf = [oeffner.current, menueKnopf.current, kopfKnopf.current].find(sichtbar);
      knopf?.focus({ preventScroll: true });
    }
  }, []);

  // Stan menu w <html>: blokada przewijania i ukrycie „Termin wählen” sterują się z CSS (jak w makiecie)
  useEffect(() => {
    const html = document.documentElement;
    if (menue) html.dataset.menue = "offen"; else delete html.dataset.menue;
    if (tafel.current) (tafel.current as HTMLElement & { inert: boolean }).inert = !menue;
    if (menue) tafel.current?.querySelector<HTMLAnchorElement>("a")?.focus({ preventScroll: true });
    if (!menue) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") oeffneMenue(false, true); };
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [menue, oeffneMenue]);

  // Zmiana strony zamyka menu
  useEffect(() => { setMenue(false); setSwOffen(null); }, [pathname]);
  useEffect(() => () => { delete document.documentElement.dataset.menue; }, []);

  // Po pierwszym przewinięciu belka jest trochę mniejsza
  useEffect(() => {
    const html = document.documentElement;
    const f = () => html.classList.toggle("gescrollt", (window.scrollY || 0) > 40);
    addEventListener("scroll", f, { passive: true });
    f();
    return () => { removeEventListener("scroll", f); html.classList.remove("gescrollt"); };
  }, []);

  // Dolna belka na telefonie: inne pływające elementy (czat, „Nach oben”, stopka) wiedzą, ile miejsca zajmuje
  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle("stp-mit-leiste", variante !== "kasse");
    return () => html.classList.remove("stp-mit-leiste");
  }, [variante]);

  const abmelden = () => {
    auth.logout();
    onLogout?.();
    setMenue(false);
    navigate("/");
  };

  const kontoZiel = angemeldet ? "/dashboard" : "/login";
  const kontoText = angemeldet ? t(KOPF.meinBereich) : t(KOPF.anmelden);
  const kontoAria = angemeldet ? t(KOPF.meinBereich) : t(KOPF.anmeldenAria);
  const zu = () => oeffneMenue(false, false);

  return (
    <div className="stp stp-kopfbereich" data-variante={variante}>
      {variante === "start" && <a className="sprung" href="#inhalt">{t(KOPF.sprung)}</a>}

      <header className="kopf">
        <Link className="logo" to="/" aria-label={t(KOPF.startseite)}>
          <img src={logo} alt="Staplero" width={134} height={48} />
        </Link>
        <Sprachwahl ort="kopf" sprache={language} offen={swOffen === "kopf"}
          setOffen={(a) => { setSwOffen(a ? "kopf" : null); if (a) setMenue(false); }} onWahl={waehleSeite} />
        <Link className="login-kopf" to={kontoZiel} aria-label={kontoAria}><IconPerson /><span>{kontoText}</span></Link>
        {variante !== "kasse" && (
          <button ref={kopfKnopf} type="button" className="kopf-menue" aria-label={menue ? t(KOPF.schliessen) : t(KOPF.menue)} aria-expanded={menue} aria-controls="menue"
            onTouchStart={vorladen} onFocus={vorladen} onClick={(e) => { oeffner.current = e.currentTarget; oeffneMenue(!menue, true); }}>
            <span className="striche" aria-hidden="true"><i /><i /></span>
          </button>
        )}
      </header>

      <div className="leiste" id="leiste" data-variante={variante}>
        <Sprachwahl ort="leiste" sprache={language} offen={swOffen === "leiste"}
          setOffen={(a) => { setSwOffen(a ? "leiste" : null); if (a) setMenue(false); }} onWahl={waehleSeite} />
        <a className="leiste-tel" href={`tel:${TEL}`} aria-label={t(KOPF.anrufenAria)}>
          <IconTelefon />
          <span className="nur-desktop">{TEL_ANZEIGE}</span><span className="nur-telefon">{t(KOPF.anrufen)}</span>
        </a>
        <Link className="leiste-login" to={kontoZiel} aria-label={kontoAria}><IconPerson /><span>{kontoText}</span></Link>
        {ctaZiel && (
          ctaZiel.href.startsWith("#")
            ? <a className="knopf knopf-signal leiste-cta" id="leiste-cta" href={ctaZiel.href} onClick={zu}>{ctaZiel.label ?? t(KOPF.termin)}</a>
            : <Link className="knopf knopf-signal leiste-cta" id="leiste-cta" to={ctaZiel.href} onClick={zu}>{ctaZiel.label ?? t(KOPF.termin)}</Link>
        )}
        <button ref={menueKnopf} className="leiste-menue" id="menue-knopf" type="button" aria-expanded={menue} aria-controls="menue"
          onPointerEnter={vorladen} onFocus={vorladen} onTouchStart={vorladen}
          onClick={(e) => { oeffner.current = e.currentTarget; oeffneMenue(!menue, true); }}>
          <span className="striche" aria-hidden="true"><i /><i /></span>
          <span className="leiste-wort">{menue ? t(KOPF.schliessen) : t(KOPF.menue)}</span>
        </button>
      </div>

      {/* Menü, runda 12: najpierw trzy drogi, które sprzedają, obok trzy spokojne strony, na dole kontakt jako jeden pas.
          „Anmelden” i „Termin wählen” są w belce i nie powtarzają się tutaj. */}
      <nav className="tafel" id="menue" aria-label={t(KOPF.hauptmenue)} ref={tafel}>
        {/* Telefon: zamknięcie w rogu menu, w miejscu przycisku menu z nagłówka (na komputerze zamyka przycisk w taśmie) */}
        <button type="button" className="tafel-zu" aria-label={t(KOPF.schliessen)} onClick={() => oeffneMenue(false, true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <ul className="tafel-links tafel-haupt">
          <li>
            <Link to="/schulungen" onClick={zu}><span className="tl-titel">{t(KOPF.kurseT)}</span><span className="tl-text">{t(KOPF.kurseX)}</span><Pfeil /></Link>
            <MenueKurse aktiv={warOffen} sprache={language} onClick={zu} />
          </li>
          <li><Link to="/firmenschulung-berlin" onClick={zu}><span className="tl-titel">{t(KOPF.firmenT)}</span><span className="tl-text">{t(KOPF.firmenX)}</span><Pfeil /></Link></li>
          <li><MenueLink href={sektion("kontakt")} onClick={zu}><span className="tl-titel">{t(KOPF.kontaktT)}</span><span className="tl-text">{t(KOPF.kontaktX)}</span><Pfeil /></MenueLink></li>
        </ul>
        <ul className="tafel-links tafel-neben">
          <li><MenueLink href={sektion("theorie")} onClick={zu}><span className="tl-titel">{t(KOPF.theorieT)}</span><span className="tl-text">{t(KOPF.theorieX)}</span><Pfeil /></MenueLink></li>
          <li><Link to="/staplerschein-test" onClick={zu}><span className="tl-titel">{t(KOPF.testT)}</span><span className="tl-text">{t(KOPF.testX)}</span><Pfeil /></Link></li>
          <li><MenueLink href={sektion("fragen")} onClick={zu}><span className="tl-titel">{t(KOPF.fragenT)}</span><span className="tl-text">{t(KOPF.fragenX)}</span><Pfeil /></MenueLink></li>
          {angemeldet && admin && (
            <li><Link to="/admin" onClick={zu}><span className="tl-titel">{t(KOPF.admin)}</span><Pfeil /></Link></li>
          )}
        </ul>
        <p className="tafel-ruf">
          <a className="tr-tel" href={`tel:${TEL}`}><IconTelefon />{TEL_ANZEIGE}</a>
          <a className="tr-mail" href="mailto:info@staplero.de">info@staplero.de</a>
          {angemeldet && <button type="button" className="tr-abmelden" onClick={abmelden}>{t(KOPF.abmelden)}</button>}
          <span>{t(KOPF.zeiten)}</span>
        </p>
      </nav>
      <div className="schleier" aria-hidden="true" onClick={zu} />

      {variante !== "kasse" && <NachOben label={t(KOPF.nachOben)} />}
    </div>
  );
};

/** Link do sekcji strony głównej: w miejscu „#id”, z innej strony przez router „/#id” */
const MenueLink = ({ href, onClick, children }: { href: string; onClick: () => void; children: React.ReactNode }) =>
  href.startsWith("#")
    ? <a href={href} onClick={onClick}>{children}</a>
    : <Link to={href} onClick={onClick}>{children}</Link>;

export default Kopf;
