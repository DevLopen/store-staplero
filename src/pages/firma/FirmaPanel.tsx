/**
 * Panel firmy (Firmenzugang): /firma/:token z maila do osoby kontaktowej, w języku firmy.
 * Widać: kurs, ważność, miejsca, lista kodów z imieniem, nazwiskiem, datą startu i statusem (Q2, bez wyników testów),
 * druk kart z wolnymi kodami (PDF z serwera, 4 karty na A4). Zwalnianie miejsc i wymiana kodów tylko w adminie (Q3).
 * Token idzie do API w nagłówku „Authorization: Firma …”, nie w adresie zapytania.
 */
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import type { Language } from "@/i18n/translations";
import { FIRMA, LANG_IN, tr } from "@/i18n/firmen.i18n";
import { KasseSeite } from "@/components/staplero/Kasse";
import "@/styles/staplero/makieta-bereich.css";
import "@/styles/staplero/konto-uklad.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
type Status = "free" | "not_started" | "in_progress" | "done";
type Seat = { id: string; code: string; status: Status; firstName: string; lastName: string; startedAt: string | null };
type Data = {
    company: { name: string; contact: { firstName: string; lastName: string }; course: Record<string, string>; courseLanguages: string[];
        validFrom: string; validTo: string; language: Language; state: "active" | "planned" };
    counts: { total: number; free: number; used: number; done: number };
    seats: Seat[];
};
type Fail = { code: "LINK_INVALID" | "INACTIVE" | "EXPIRED" | "NETWORK"; language?: Language; validTo?: string; name?: string };

const LOCALE: Record<Language, string> = { de: "de-DE", en: "en-GB", pl: "pl-PL", uk: "uk-UA" };
const ymdDate = (s: string) => new Date(`${s}T12:00:00`);
const fmt = (d: string | Date, lang: Language) => (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? ymdDate(d) : new Date(d))
    .toLocaleDateString(LOCALE[lang], { day: "2-digit", month: "2-digit", year: "numeric" });
const todayYmd = () => new Date().toLocaleDateString("en-CA");
const daysBetween = (a: string, b: string) => Math.round((+ymdDate(b) - +ymdDate(a)) / 864e5);

export default function FirmaPanel() {
    const { token = "" } = useParams();
    const { language: siteLang } = useLanguage();
    const [data, setData] = useState<Data | null>(null);
    const [fail, setFail] = useState<Fail | null>(null);
    const [filter, setFilter] = useState<"all" | Status>("all");
    const [busy, setBusy] = useState<string | null>(null);
    const [toast, setToast] = useState("");

    // osobisty link: bez wysyłania adresu (z tokenem) do innych stron i bez indeksowania
    useEffect(() => {
        const metas = [["referrer", "no-referrer"], ["robots", "noindex, nofollow"]].map(([name, content]) => {
            const m = document.createElement("meta"); m.name = name; m.content = content; document.head.appendChild(m); return m;
        });
        return () => metas.forEach(m => m.remove());
    }, []);
    useEffect(() => {
        let off = false;
        fetch(`${API}/firmen/panel`, { headers: { Authorization: `Firma ${token}` } })
            .then(async r => {
                const d = await r.json().catch(() => ({}));
                if (off) return;
                if (r.ok) setData(d); else setFail({ code: d.code === "INACTIVE" || d.code === "EXPIRED" ? d.code : "LINK_INVALID", language: d.language, validTo: d.validTo, name: d.name });
            })
            .catch(() => { if (!off) setFail({ code: "NETWORK" }); });
        return () => { off = true; };
    }, [token]);

    const lang: Language = data?.company.language || fail?.language || (siteLang as Language) || "de";
    const T = (k: keyof typeof FIRMA, v: Record<string, string | number> = {}) => tr(FIRMA, k, lang, v);
    useEffect(() => { document.documentElement.lang = lang; document.title = `${T("area")} · STAPLERO`; }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 2400); return () => clearTimeout(t); }, [toast]);

    const counts = useMemo(() => {
        const s = data?.seats ?? [];
        return { all: s.length, free: s.filter(x => x.status === "free").length, not_started: s.filter(x => x.status === "not_started").length,
            in_progress: s.filter(x => x.status === "in_progress").length, done: s.filter(x => x.status === "done").length };
    }, [data]);

    const pdf = async (seatId?: string) => {
        setBusy(seatId || "all");
        try {
            const r = await fetch(`${API}/firmen/panel/pdf${seatId ? `?seat=${encodeURIComponent(seatId)}` : ""}`, { headers: { Authorization: `Firma ${token}` } });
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
        <KasseSeite art="konto" klasse="bereich-seite firma-bereich" wo={T("area")} sprachwahl={false}
            rechts={name ? <span className="b-ich"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" /></svg><span>{name}</span></span> : null}>
            <main id="inhalt" className="kasse2 konto bereich" lang={lang}>{inhalt}</main>
        </KasseSeite>
    );

    if (fail) {
        const [h, p] = fail.code === "INACTIVE" ? [T("offTitle"), T("offText")]
            : fail.code === "EXPIRED" ? [T("expTitle"), T("expText", { date: fail.validTo ? fmt(fail.validTo, lang) : "" })]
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
                <button type="button" className="knopf knopf-signal" disabled={!counts.free || !!busy} aria-busy={busy === "all" || undefined} onClick={() => pdf()}>{T("printAll", { n: counts.free })}</button>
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
                        <button type="button" className="knopf knopf-rand" onClick={() => copy(s.code)} aria-label={`${T("copy")} ${s.code}`}>{T("copy")}</button>
                        <button type="button" className="knopf knopf-rand" disabled={!!busy} aria-busy={busy === s.id || undefined} onClick={() => pdf(s.id)} aria-label={`${T("printOne")} ${s.code}`}>{T("printOne")}</button>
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
