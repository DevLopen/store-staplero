/**
 * Panel firmy (Firmenzugang): /firma/:token z maila do osoby kontaktowej, w języku firmy.
 * Widać: kurs, ważność, miejsca, lista kodów z imieniem, nazwiskiem, datą startu i statusem (Q2, bez wyników testów),
 * druk kart z wolnymi kodami (PDF z serwera, 4 karty na A4). Zwalnianie miejsc i wymiana kodów tylko w adminie (Q3).
 * Token idzie do API w nagłówku „Authorization: Firma …”, nie w adresie zapytania.
 * 7.12: ten sam widok w trzech trybach: link (z maila, do tego karta konta FirmaKonto), konto (/firma/konto/:id,
 * sesja osoby kontaktowej, język strony) i admin (/firma/vorschau/:id, tylko odczyt, pasek „Vorschau als Admin”).
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import type { Language } from "@/i18n/translations";
import { FIRMA, LANG_IN, tr } from "@/i18n/firmen.i18n";
import { KasseSeite } from "@/components/staplero/Kasse";
import { getToken } from "@/utils/auth";
import FirmaKonto from "./FirmaKonto";
import "@/styles/staplero/makieta-bereich.css";
import "@/styles/staplero/konto-uklad.css";
import "@/styles/staplero/firma-konto.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
type Status = "free" | "not_started" | "in_progress" | "done";
type Seat = { id: string; code: string; status: Status; firstName: string; lastName: string; startedAt: string | null };
type Data = {
    company: { name: string; contact: { firstName: string; lastName: string }; course: Record<string, string>; courseLanguages: string[];
        validFrom: string; validTo: string; language: Language; state: "active" | "planned" };
    counts: { total: number; free: number; used: number; done: number };
    seats: Seat[];
};
type Fail = { code: "LINK_INVALID" | "INACTIVE" | "EXPIRED" | "NETWORK" | "LINK_REVOKED" | "NOT_FOUND" | "NO_ADMIN"; language?: Language; validTo?: string; name?: string };
type Modus = "link" | "konto" | "admin";
type Preview = { state: "active" | "planned" | "inactive" | "expired"; panelLinkActive: boolean };
const KNOWN: Fail["code"][] = ["INACTIVE", "EXPIRED", "LINK_REVOKED"];

const LOCALE: Record<Language, string> = { de: "de-DE", en: "en-GB", pl: "pl-PL", uk: "uk-UA" };
const ymdDate = (s: string) => new Date(`${s}T12:00:00`);
const fmt = (d: string | Date, lang: Language) => (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? ymdDate(d) : new Date(d))
    .toLocaleDateString(LOCALE[lang], { day: "2-digit", month: "2-digit", year: "numeric" });
const todayYmd = () => new Date().toLocaleDateString("en-CA");
const daysBetween = (a: string, b: string) => Math.round((+ymdDate(b) - +ymdDate(a)) / 864e5);

export default function FirmaPanel({ modus = "link" }: { modus?: Modus }) {
    const { token = "", id = "" } = useParams();
    const nav = useNavigate();
    const { language: siteLang } = useLanguage();
    const [data, setData] = useState<Data & { preview?: Preview } | null>(null);
    const [fail, setFail] = useState<Fail | null>(null);
    const [filter, setFilter] = useState<"all" | Status>("all");
    const [busy, setBusy] = useState<string | null>(null);
    const [toast, setToast] = useState("");

    // osobisty link: bez wysyłania adresu (z tokenem) do innych stron; noindex ustawia RobotsMeta (src/seo/noindex.ts)
    useEffect(() => {
        const metas = [["referrer", "no-referrer"]].map(([name, content]) => {
            const m = document.createElement("meta"); m.name = name; m.content = content; document.head.appendChild(m); return m;
        });
        return () => metas.forEach(m => m.remove());
    }, []);
    // adres i nagłówek wg trybu: token z linku albo sesja konta / admina (Bearer)
    const base = modus === "link" ? `${API}/firmen/panel` : modus === "konto" ? `${API}/firmen/meine/${encodeURIComponent(id)}` : `${API}/firmen/admin/${encodeURIComponent(id)}/vorschau`;
    const auth = (): Record<string, string> => modus === "link" ? { Authorization: `Firma ${token}` } : { Authorization: `Bearer ${getToken() || ""}` };
    useEffect(() => {
        let off = false;
        if (modus !== "link" && !getToken()) { nav("/login"); return; }
        fetch(base, { headers: auth() })
            .then(async r => {
                const d = await r.json().catch(() => ({}));
                if (off) return;
                if (r.ok) return setData(d);
                if (modus !== "link" && r.status === 401) return nav("/login");
                const code: Fail["code"] = KNOWN.includes(d.code) ? d.code : modus === "admin" ? "NO_ADMIN" : modus === "konto" ? "NOT_FOUND" : "LINK_INVALID";
                setFail({ code, language: d.language, validTo: d.validTo, name: d.name });
            })
            .catch(() => { if (!off) setFail({ code: "NETWORK" }); });
        return () => { off = true; };
    }, [base]); // eslint-disable-line react-hooks/exhaustive-deps

    // konto: język strony (osoba sama go wybiera); link i podgląd admina: język firmy (admin widzi to, co firma)
    const lang: Language = modus === "konto" ? (siteLang as Language) || "de" : data?.company.language || fail?.language || (siteLang as Language) || "de";
    const preview = modus === "admin";
    const T = (k: keyof typeof FIRMA, v: Record<string, string | number> = {}) => tr(FIRMA, k, lang, v);
    useEffect(() => { document.documentElement.lang = lang; document.title = `${T("area")} · STAPLERO`; }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 2400); return () => clearTimeout(t); }, [toast]);

    const counts = useMemo(() => {
        const s = data?.seats ?? [];
        return { all: s.length, free: s.filter(x => x.status === "free").length, not_started: s.filter(x => x.status === "not_started").length,
            in_progress: s.filter(x => x.status === "in_progress").length, done: s.filter(x => x.status === "done").length };
    }, [data]);

    const pdf = async (seatId?: string) => {
        if (preview) return;
        setBusy(seatId || "all");
        try {
            const r = await fetch(`${base}/pdf${seatId ? `?seat=${encodeURIComponent(seatId)}` : ""}`, { headers: auth() });
            if (!r.ok) throw new Error();
            const url = URL.createObjectURL(await r.blob());
            const a = document.createElement("a");
            a.href = url; a.download = `Zugangskarten-${(data?.company.name || "Firma").replace(/[^\w-]+/g, "-")}${seatId ? "-1" : ""}.pdf`;
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch { setToast(T("pdfError")); }
        finally { setBusy(null); }
    };
    const copy = async (code: string) => {
        try { await navigator.clipboard.writeText(code); setToast(T("copied")); } catch { setToast(code); }
    };

    // Wygląd makiety firma.html (runda 23): wąski nagłówek „Firmenbereich” z imieniem osoby kontaktowej, bez wyboru języka
    // (panel ma język firmy), fakty, „So verteilen Sie die Codes”, lista kodów z filtrem.
    const seite = (inhalt: React.ReactNode, name?: string) => (
        <KasseSeite art="konto" klasse={`bereich-seite firma-bereich${preview ? " firma-vorschau" : ""}`} wo={T("area")} sprachwahl={modus === "konto"}
            rechts={name ? <span className="b-ich"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" /></svg><span>{name}</span></span> : null}>
            {preview && <div className="f-vorschau" role="note" lang="de">
                <p><strong>Vorschau als Admin.</strong> So sieht die Firma ihren Firmenbereich. Nur lesen: Es wird nichts gespeichert und nichts an die Firma gesendet.
                    {data?.preview && !data.preview.panelLinkActive && <> Der Link ist gesperrt, die Firma sieht den Bereich gerade nicht.</>}
                    {data?.preview && (data.preview.state === "inactive" || data.preview.state === "expired") && <> Der Zugang ist {data.preview.state === "inactive" ? "deaktiviert" : "abgelaufen"}, die Firma sieht stattdessen einen Hinweis.</>}</p>
                <Link className="knopf knopf-rand" to={`/admin?firma=${encodeURIComponent(id)}#firmen`}>Zurück zur Firma</Link>
            </div>}
            <main id="inhalt" className="kasse2 konto bereich" lang={lang}>
                {modus === "konto" && <p className="f-zurueck"><Link className="textlink" to="/dashboard">{T("backToAccount")}</Link></p>}
                {inhalt}
            </main>
        </KasseSeite>
    );

    if (fail) {
        if (fail.code === "NO_ADMIN") return seite(<div className="konto-karte blatt" role="alert" lang="de"><h1>Nur für Admins</h1>
            <p className="konto-lead">Die Vorschau des Firmenbereichs ist nur mit einem Admin-Konto erreichbar.</p></div>);
        const [h, p] = fail.code === "INACTIVE" ? [T("offTitle"), T("offText")]
            : fail.code === "EXPIRED" ? [T("expTitle"), T("expText", { date: fail.validTo ? fmt(fail.validTo, lang) : "" })]
                : fail.code === "LINK_REVOKED" ? [T("revokedTitle"), T("revokedText")]
                    : fail.code === "NOT_FOUND" ? [T("missingTitle"), T("missingText")]
                        : [T("badTitle"), T("badText")];
        return seite(<div className="konto-karte blatt" role="alert">
            {fail.name && <p>{fail.name}</p>}
            <h1>{h}</h1><p className="konto-lead">{p}</p>
            <p><a href="mailto:info@staplero.de">info@staplero.de</a></p>
        </div>);
    }
    if (!data) return seite(<p className="ko-laden" role="status" aria-busy="true">{T("loading")}</p>);

    const c = data.company;
    const contact = `${c.contact.firstName} ${c.contact.lastName}`.trim();
    const course = c.course[lang] || c.course.de || Object.values(c.course)[0] || "";
    const today = todayYmd();
    const left = daysBetween(today, c.validTo);
    const planned = c.state === "planned";
    const rows = data.seats.filter(s => filter === "all" || s.status === filter);
    const FILTERS: ["all" | Status, string][] = [["all", T("all")], ["free", T("st_free")], ["not_started", T("st_not_started")], ["in_progress", T("st_in_progress")], ["done", T("st_done")]];
    // stan słowem i kolorem (makieta): zakończone zielony, w trakcie turkus, nierozpoczęte szary, wolne pomarańczowy
    const STAND: Record<Status, string> = { done: "fertig", in_progress: "laeuft", not_started: "gebucht", free: "offen" };
    const leg = [["fertig", T("legDone", { n: counts.done }), counts.done], ["laeuft", T("legRun", { n: counts.in_progress }), counts.in_progress],
        ["gebucht", T("legNew", { n: counts.not_started }), counts.not_started], ["offen", T("legFree", { n: counts.free }), counts.free]] as const;

    return seite(<>
        <div className="b-kopf"><h1>{c.name}</h1><p className="konto-lead">{T("hello", { name: contact })}</p></div>
        {modus === "link" && <FirmaKonto token={token} lang={lang} />}

        <section className="blatt f-fakten" aria-label={T("course")}>
            <div><span className="k-hilfe">{T("course")}</span><strong>{course}</strong>
                {c.courseLanguages.length > 0 && <span>{T("languages", { list: c.courseLanguages.map(l => LANG_IN[lang][l] || l).join(", ") })}</span>}</div>
            <div><span className="k-hilfe">{T("validity")}</span><strong>{T("range", { a: fmt(c.validFrom, lang), b: fmt(c.validTo, lang) })}</strong>
                <span>{planned ? T("startsIn", { date: fmt(c.validFrom, lang) }) : left > 0 ? T("daysLeft", { n: left }) : T("lastDay")}</span></div>
            <div><span className="k-hilfe">{T("seats")}</span><strong>{T("freeOf", { a: counts.free, b: counts.all })}</strong>
                <div className="f-balken" role="img" aria-label={leg.map(x => x[1]).join(", ")}>
                    {leg.map(([st, , n]) => <i key={st} data-stand={st} style={{ flex: n }} />)}
                </div>
                <ul className="f-legende">{leg.map(([st, text]) => <li key={st} data-stand={st}>{text}</li>)}</ul>
            </div>
        </section>

        <section className="blatt" aria-labelledby="f-wie">
            <h2 id="f-wie">{T("howTitle")}</h2>
            <ul className="schritte-liste f-wie">
                <li><strong>{T("how1t")}</strong>{T("how1")}</li>
                <li><strong>{T("how2t")}</strong>{T("how2")}</li>
                <li><strong>{T("how3t")}</strong>{T("how3")}</li>
            </ul>
        </section>

        <section className="blatt f-codes" aria-labelledby="f-codes-t">
            <div className="b-titelzeile"><h2 id="f-codes-t">{T("codes")}</h2>
                <button type="button" className="knopf knopf-signal" disabled={preview || !counts.free || !!busy} aria-busy={busy === "all" || undefined} onClick={() => pdf()}>{T("printAll", { n: counts.free })}</button>
            </div>
            <div className="chips f-filter" role="group" aria-label={T("filter")}>
                {FILTERS.map(([k, label]) => <button key={k} type="button" className="chip-knopf" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label} <small>{counts[k]}</small></button>)}
            </div>
            <ul className="fc-liste">
                {rows.length === 0 && <li className="fc-leer">{T("empty")}</li>}
                {rows.map(s => <li key={s.id}>
                    <span className="b-code">{s.code}</span>
                    <em data-stand={STAND[s.status]}>{T(`st_${s.status}` as keyof typeof FIRMA)}</em>
                    <span className="fc-wer">{s.status === "free" ? <span>{T("notGiven")}</span>
                        : <><strong>{`${s.firstName} ${s.lastName}`.trim()}</strong>{s.startedAt && <span>{T("started", { date: fmt(s.startedAt, lang) })}</span>}</>}</span>
                    <span className="fc-akt">{s.status === "free" && <>
                        <button type="button" className="knopf knopf-rand" disabled={preview} onClick={() => copy(s.code)} aria-label={`${T("copy")} ${s.code}`}>{T("copy")}</button>
                        <button type="button" className="knopf knopf-rand" disabled={preview || !!busy} aria-busy={busy === s.id || undefined} onClick={() => pdf(s.id)} aria-label={`${T("printOne")} ${s.code}`}>{T("printOne")}</button>
                    </>}</span>
                </li>)}
            </ul>
            <p className="f-mehr">{T("more")} <a href={`mailto:info@staplero.de?subject=${encodeURIComponent(T("moreSubject", { company: c.name }))}`}>{T("moreLink")}</a></p>
        </section>
        <p className="k-hilfe">{T("privacy")}</p>
        <p className="k-hilfe">{T("help")} <a href="mailto:info@staplero.de">info@staplero.de</a></p>
        {toast && <p className="b-toast" role="status">{toast}</p>}
    </>, contact);
}
