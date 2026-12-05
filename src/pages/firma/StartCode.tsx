/**
 * Start pracownika z kodem firmowym: /start (QR z karty prowadzi na /start?code=XXXX-XXXX).
 * Pierwsze wejście: kod, Vorname, Nachname, język kursu, własny 4-cyfrowy PIN (Q1, bez e-maila) → konto i kurs.
 * Kolejne: kod + PIN. Po resecie PIN-u przez admina: kod + nowy PIN. Język strony jak reszta serwisu (LanguageContext).
 */
import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import type { Language } from "@/i18n/translations";
import { LANG_NATIVE, START, tr } from "@/i18n/firmen.i18n";
import { KasseSeite } from "@/components/staplero/Kasse";
import "@/styles/staplero/makieta-bereich.css";
import "@/styles/staplero/konto-uklad.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const LANGS: Language[] = ["de", "en", "pl", "uk"];
type Mode = "new" | "login" | "pin";
type Check = { status: "free" | "claimed" | "pin_reset"; company: string; course: Record<string, string>; courseLanguages: string[]; companyLanguage: Language };
/** Treść komunikatu liczona przy renderze, żeby zmiana języka strony tłumaczyła też komunikaty już widoczne. */
type Msg = { tone: "good" | "err" | "info"; text: () => string } | null;

const ALPHA = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
/** Wpis → XXXX-XXXX (wielkie litery, myślnik po 4 znakach; O→0 i I/L→1 nie występują w kodach, więc zostają odrzucone) */
const shape = (v: string) => {
    const raw = v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    return raw.length > 4 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw;
};
const complete = (c: string) => /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(c);
const badChars = (c: string) => [...c.replace("-", "")].some(ch => !ALPHA.includes(ch));
const fmtDay = (ymd: string, lang: Language) => new Date(`${ymd}T12:00:00`).toLocaleDateString({ de: "de-DE", en: "en-GB", pl: "pl-PL", uk: "uk-UA" }[lang], { day: "2-digit", month: "2-digit", year: "numeric" });


export default function StartCode() {
    const { language, setLanguage } = useLanguage();
    const lang = (LANGS.includes(language as Language) ? language : "de") as Language;
    const T = (k: keyof typeof START, v: Record<string, string | number> = {}) => tr(START, k, lang, v);
    const { login } = useAuth();
    const nav = useNavigate();
    const [sp] = useSearchParams();
    const [mode, setMode] = useState<Mode>(sp.get("login") ? "login" : "new");
    const [code, setCode] = useState(() => shape(sp.get("code") || ""));
    const [check, setCheck] = useState<Check | null>(null);
    const [codeMsg, setCodeMsg] = useState<Msg>(null);
    const [checking, setChecking] = useState(false);
    const [first, setFirst] = useState("");
    const [last, setLast] = useState("");
    const [courseLang, setCourseLang] = useState<Language>(lang);
    const [pin, setPin] = useState("");
    const [showPin, setShowPin] = useState(false);
    const [errs, setErrs] = useState<{ first?: boolean; last?: boolean; pin?: boolean }>({});
    const [formMsg, setFormMsg] = useState<string | (() => string)>("");
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState<{ name: string; code: string; courseId: string } | null>(null);
    const lastChecked = useRef("");

    useEffect(() => { document.title = `${T("title")} · STAPLERO`; document.documentElement.lang = lang; }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps
    // kod z karty (QR) nie zostaje w pasku adresu ani w historii
    useEffect(() => { if (sp.get("code")) window.history.replaceState(null, "", "/start"); }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const errText = (d: any, status: number) => {
        if (status === 429 && d.code === "LOCKED") return T("locked", { time: new Date(d.until).toLocaleTimeString({ de: "de-DE", en: "en-GB", pl: "pl-PL", uk: "uk-UA" }[lang], { hour: "2-digit", minute: "2-digit" }) });
        if (status === 429) return T("rate");
        switch (d.code) {
            case "UNKNOWN": return T("unknown");
            case "INACTIVE": return T("inactive");
            case "EXPIRED": return T("expired", { date: d.validTo ? fmtDay(d.validTo, lang) : "" });
            case "PLANNED": return T("planned", { date: d.validFrom ? fmtDay(d.validFrom, lang) : "" });
            case "USED": return T("used");
            case "PIN_WRONG": return T("pinWrong", { n: d.left ?? 0 });
            case "PIN_FORMAT": return T("pinErr");
            case "NOT_CLAIMED": return T("unknown");
            default: return T("network");
        }
    };
    const self = useRef({ T, errText, lang });
    self.current = { T, errText, lang };

    // sprawdzenie kodu, gdy ma 8 znaków
    useEffect(() => {
        if (!complete(code)) { setCheck(null); setCodeMsg(null); lastChecked.current = ""; return; }
        if (badChars(code)) { setCheck(null); setCodeMsg({ tone: "err", text: () => self.current.T("unknown") }); return; }
        if (lastChecked.current === code) return;
        lastChecked.current = code;
        let off = false;
        setChecking(true);
        fetch(`${API}/firmen/code/check`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) })
            .then(async r => {
                const d = await r.json().catch(() => ({}));
                if (off) return;
                if (!r.ok) { setCheck(null); setCodeMsg({ tone: "err", text: () => self.current.errText(d, r.status) }); return; }
                setCheck(d);
                const courseName = () => d.course?.[self.current.lang] || d.course?.de || "";
                if (d.status === "claimed") { setMode("login"); setCodeMsg(mode === "login" ? { tone: "good", text: () => self.current.T("ok", { company: d.company, course: courseName() }) } : { tone: "info", text: () => self.current.T("used") }); }
                else if (d.status === "pin_reset") { setMode("pin"); setCodeMsg({ tone: "info", text: () => self.current.T("pinReset") }); }
                else {
                    setMode("new"); setCodeMsg({ tone: "good", text: () => self.current.T("ok", { company: d.company, course: courseName() }) });
                    if (!d.courseLanguages?.includes(courseLang)) setCourseLang((d.courseLanguages?.[0] as Language) || "de");
                }
            })
            .catch(() => { if (!off) { setCodeMsg({ tone: "err", text: () => self.current.T("network") }); lastChecked.current = ""; } })
            .finally(() => { if (!off) setChecking(false); });
        return () => { off = true; };
    }, [code, lang]); // eslint-disable-line react-hooks/exhaustive-deps

    const finish = (d: any, name?: string) => {
        login(d.user, d.token);
        const l = (mode === "new" ? courseLang : d.language) as Language;
        if (LANGS.includes(l)) setLanguage(l);
        if (mode === "new") setDone({ name: name || d.user.name, code, courseId: d.courseId });
        else nav(`/lernen/${d.courseId}`, { replace: true });
    };

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        setFormMsg("");
        const er = { first: mode === "new" && !first.trim(), last: mode === "new" && !last.trim(), pin: !/^\d{4}$/.test(pin) };
        setErrs(er);
        if (!complete(code) || badChars(code)) { setCodeMsg({ tone: "err", text: () => self.current.T("unknown") }); return; }
        if (er.first || er.last || er.pin) return;
        setBusy(true);
        try {
            const path = mode === "new" ? "claim" : mode === "pin" ? "pin" : "login";
            const body = mode === "new" ? { code, firstName: first.trim(), lastName: last.trim(), pin, language: courseLang } : { code, pin };
            const r = await fetch(`${API}/firmen/code/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
            const d = await r.json().catch(() => ({}));
            if (!r.ok) {
                if (d.code === "USED") { setMode("login"); setPin(""); }
                if (d.code === "PIN_RESET") { setMode("pin"); setCodeMsg({ tone: "info", text: () => self.current.T("pinReset") }); return; }
                setFormMsg(() => () => self.current.errText(d, r.status));
                return;
            }
            finish(d, first.trim());
        } catch { setFormMsg(() => () => self.current.T("network")); }
        finally { setBusy(false); }
    };

    // Wygląd makiety start.html (runda 23): wąski nagłówek z językiem strony i telefonem, karta konta.
    const seite = (inhalt: React.ReactNode) => (
        <KasseSeite art="konto" klasse="bereich-seite start-bereich" wo="">
            <main id="inhalt" className="kasse2 konto bereich" lang={lang}>{inhalt}</main>
        </KasseSeite>
    );
    const kontakt = <p className="konto-kontakt">{T("contact")} <a href="mailto:info@staplero.de">info@staplero.de</a></p>;

    if (done) return seite(
        <div className="konto-karte blatt" aria-live="polite">
            <div>
                <h1>{T("doneTitle", { name: done.name })}</h1>
                <p className="konto-lead">{T("doneText")}</p>
                <p className="st-box"><span className="k-hilfe">{T("yourCode")}</span><strong className="b-code">{done.code}</strong></p>
                <div className="konto-knoepfe"><button type="button" className="knopf knopf-signal" onClick={() => nav(`/lernen/${done.courseId}`, { replace: true })}>{T("toCourse")}</button></div>
            </div>
            {kontakt}
        </div>);

    const langs = (check?.courseLanguages?.length ? check.courseLanguages : LANGS) as Language[];
    const msgClass = (t: "good" | "err" | "info") => `st-meldung ${t === "good" ? "gut" : t === "err" ? "schlecht" : ""}`;
    return seite(
        <div className="konto-karte blatt">
            <div>
                <h1>{mode === "login" ? T("loginTitle") : T("title")}</h1>
                <p className="konto-lead">{mode === "login" ? T("loginLead") : T("lead")}</p>
            </div>
            <form onSubmit={submit} noValidate>
                <div className="k-felder d-felder konto-felder">
                    <label className="d-voll">{T("code")}
                        <input id="st-code" className="b-codefeld" value={code} onChange={e => setCode(shape(e.target.value))} maxLength={9} placeholder="XXXX-XXXX"
                            autoComplete="off" autoCapitalize="characters" spellCheck={false} inputMode="text" aria-describedby="st-code-h st-code-m"
                            aria-invalid={codeMsg?.tone === "err" || undefined} autoFocus={!code} />
                        <span className="k-hilfe" id="st-code-h">{T("codeHint")}</span>
                        <span id="st-code-m" aria-live="polite">
                            {checking ? <span className="st-meldung">{T("checking")}</span>
                                : codeMsg && <span className={msgClass(codeMsg.tone)}>{codeMsg.text()}</span>}
                        </span>
                    </label>
                    {mode === "new" && <>
                        <label>{T("firstName")}
                            <input id="st-first" value={first} onChange={e => { setFirst(e.target.value); setErrs(x => ({ ...x, first: false })); }} autoComplete="given-name" maxLength={50}
                                aria-invalid={errs.first || undefined} aria-describedby={errs.first ? "st-first-e" : undefined} />
                            {errs.first && <span className="k-feldfehler" id="st-first-e">{T("need")}</span>}
                        </label>
                        <label>{T("lastName")}
                            <input id="st-last" value={last} onChange={e => { setLast(e.target.value); setErrs(x => ({ ...x, last: false })); }} autoComplete="family-name" maxLength={50}
                                aria-invalid={errs.last || undefined} aria-describedby={errs.last ? "st-last-e" : undefined} />
                            {errs.last && <span className="k-feldfehler" id="st-last-e">{T("need")}</span>}
                        </label>
                    </>}
                </div>
                {mode === "new" && (
                    <fieldset className="st-sprachen">
                        <legend>{T("courseLang")}</legend>
                        <div className="chips">
                            {langs.map(l => (
                                <label key={l} className="chip">
                                    <input type="radio" name="kurssprache-start" value={l} checked={courseLang === l} onChange={() => { setCourseLang(l); setLanguage(l); }} />
                                    <span className="ku-fl"><i className={`fl fl-${l}`} aria-hidden="true" /><span lang={l}>{LANG_NATIVE[l]}</span></span>
                                </label>
                            ))}
                        </div>
                    </fieldset>
                )}
                <div className="k-felder d-felder konto-felder">
                    <label className="d-voll">{mode === "login" ? T("pin") : T("pinNew")}
                        <span className="pw">
                            <input id="st-pin" type={showPin ? "text" : "password"} inputMode="numeric" pattern="[0-9]*" maxLength={4} value={pin}
                                onChange={e => { setPin(e.target.value.replace(/\D/g, "").slice(0, 4)); setErrs(x => ({ ...x, pin: false })); }}
                                autoComplete={mode === "login" ? "current-password" : "new-password"} aria-invalid={errs.pin || undefined} aria-describedby="st-pin-h" />
                            <button className="pw-zeigen" type="button" onClick={() => setShowPin(s => !s)} aria-pressed={showPin}>{showPin ? T("hide") : T("show")}</button>
                        </span>
                        <span id="st-pin-h">{errs.pin ? <span className="k-feldfehler">{T("pinErr")}</span> : mode !== "login" && <span className="k-hilfe">{T("pinHint")}</span>}</span>
                    </label>
                </div>
                {formMsg && <p className="k-fehler" role="alert">{typeof formMsg === "function" ? formMsg() : formMsg}</p>}
                <button type="submit" className="knopf knopf-signal" disabled={busy} aria-busy={busy || undefined}>{mode === "login" ? T("goLogin") : mode === "pin" ? T("goPin") : T("go")}</button>
                {mode === "new" && <p className="k-hilfe konto-recht">{T("fine")} <Link to="/datenschutz" target="_blank">{T("ds")}</Link>.</p>}
                <p className="konto-wechsel">{mode === "new"
                    ? <>{T("alt")} <button type="button" className="d-textknopf" onClick={() => { setMode("login"); setFormMsg(""); }}>{T("altA")}</button></>
                    : <>{T("altNew")} <button type="button" className="d-textknopf" onClick={() => { setMode("new"); setFormMsg(""); lastChecked.current = ""; setCode(c => c); }}>{T("altNewA")}</button></>}</p>
            </form>
            {kontakt}
        </div>);
}
