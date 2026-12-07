import { createContext, ReactNode, useContext, useState } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { KOPF, FUSS } from "@/i18n/startseite.i18n";
import { KASSE, tx as ktx } from "@/i18n/kasse.i18n";
import logo from "@/assets/staplero/img/logo.svg";
import Sprachwahl from "@/components/staplero/Sprachwahl";
import { Lang, LANGS } from "./types";
import { ui } from "./ui";
import "./player.css";
import "@/styles/staplero/makieta.css";
import "@/styles/staplero/anpassungen.css";
import "@/styles/staplero/makieta-kurs.css";
import "@/styles/staplero/makieta-konto.css";
import "@/styles/staplero/kasse-uklad.css";
import "@/styles/staplero/makieta-bereich.css";
import "@/styles/staplero/konto-uklad.css";
import "@/styles/staplero/makieta-lernen.css";
import "@/styles/staplero/lernen-uklad.css";

export const useLearnLang = (): Lang => {
    const { language } = useLanguage();
    return (LANGS as readonly string[]).includes(language) ? (language as Lang) : "de";
};

/** Element ścieżki w nagłówku (Kundenbereich jest zawsze pierwszy). Ostatni element to bieżąca strona. */
export interface Crumb { label: string; to: string }

/** Klasy opakowania .stp ustawiane z głębi strony (spis treści i pomoc w lekcji: inhalt-offen, hilfe-offen). */
const ShellCtx = createContext<(cls: string) => void>(() => undefined);
export const useShellClass = () => useContext(ShellCtx);

const ICH = "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5";

/**
 * Strony kursu online w wyglądzie makiety (lernen.html, lektion.html, tests.html, fragen.html, 7.12.2026):
 * wąski nagłówek jak w koncie (logo, ścieżka, język strony, imię), treść strony, na stronach przeglądowych krótka stopka.
 * `klasse`: klasy strony z makiety (np. „lektion-seite”, „ohne-inhalt”, „mit-aktion”).
 */
export default function LearnShell({ children, crumbs = [], klasse = "", fuss = true }: {
    children: ReactNode; crumbs?: Crumb[]; klasse?: string; fuss?: boolean;
}) {
    const { language, setLanguage } = useLanguage();
    const lang = useLearnLang();
    const [swOffen, setSwOffen] = useState(false);
    const [extra, setExtra] = useState("");
    const name = (typeof localStorage !== "undefined" && localStorage.getItem("userName")) || "";
    const l = (o: Record<string, string>) => o[language] ?? o.de;
    const pfad: Crumb[] = [{ label: ui("account", lang), to: "/dashboard" }, ...crumbs];
    return (
        <ShellCtx.Provider value={setExtra}>
            <div className={`stp kasse-seite konto-seite bereich-seite lern-seite ${klasse} ${extra}`.replace(/\s+/g, " ").trim()}>
                <a className="sprung" href="#inhalt">{l(KOPF.sprung)}</a>
                <header className="kasse-kopf l-kopf">
                    <Link className="logo" to="/" aria-label={l(KOPF.startseite)}>
                        <img src={logo} alt="Staplero" width={122} height={44} />
                    </Link>
                    <nav className="l-pfad" aria-label={ui("path", lang)}>
                        {pfad.map((c, i) => (
                            <span key={c.to + i} style={{ display: "contents" }}>
                                {i > 0 && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>}
                                <Link to={c.to} aria-current={i === pfad.length - 1 ? "page" : undefined}>{c.label}</Link>
                            </span>
                        ))}
                    </nav>
                    <span className="kk-luecke" />
                    <Sprachwahl ort="kopf" sprache={language} offen={swOffen} setOffen={setSwOffen} onWahl={setLanguage} />
                    {name && (
                        <Link className="b-ich" to="/dashboard#profil" aria-label={ui("profile", lang, { n: name })}>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICH} /></svg><span>{name}</span>
                        </Link>
                    )}
                </header>
                {children}
                {fuss && (
                    <footer className="fuss kasse-fuss">
                        <nav aria-label={ktx(KASSE.rechtliches, language)}>
                            <Link to="/impressum">{l(FUSS.impressum)}</Link>
                            <Link to="/datenschutz">{l(FUSS.datenschutz)}</Link>
                            <Link to="/agb">{l(FUSS.agb)}</Link>
                        </nav>
                        <p>© {new Date().getFullYear()} Staplero. {l(FUSS.rechte)}</p>
                    </footer>
                )}
            </div>
        </ShellCtx.Provider>
    );
}

/** Link „zurück” nad treścią na telefonie (na komputerze jest ścieżka w nagłówku). */
export const ZurueckLink = ({ to, children }: { to: string; children: ReactNode }) => (
    <Link className="l-zurueck" to={to}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg> {children}</Link>
);

/** Ikony makiety (lernen.js, IC). */
export const IC = {
    haken: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
    kreuz: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>,
    rechts: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>,
    links: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>,
    schloss: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>,
    liste: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>,
    unten: <svg className="pfeil" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>,
    uhr: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
    spiel: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M10 8.5l5 3.5-5 3.5z" /></svg>,
};

/** Daty jak w koncie: „16.12.2026” i „16. Dezember 2026”. */
export const LOC: Record<Lang, string> = { de: "de-DE", en: "en-GB", pl: "pl-PL", uk: "uk-UA" };
export const datum = (d: string | Date, lang: Lang) => new Date(d).toLocaleDateString(LOC[lang], { day: "2-digit", month: "2-digit", year: "numeric" });
export const datumLang = (d: string | Date, lang: Lang) => new Date(d).toLocaleDateString(LOC[lang], { day: "numeric", month: "long", year: "numeric" });
export const tageBis = (d: string | Date) => Math.max(0, Math.ceil((new Date(d).getTime() - Date.now()) / 864e5));
/** Tytuły z panelu bywają zapisane z encją. */
export const clean = (s: string) => s.replace(/&amp;/g, "&");
