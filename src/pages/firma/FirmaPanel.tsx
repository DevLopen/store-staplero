/**
 * Panel firmy (Firmenzugang): /firma/:token z maila do osoby kontaktowej, w języku firmy.
 * Widać: kurs, ważność, miejsca, lista kodów z imieniem, nazwiskiem, datą startu i statusem (Q2, bez wyników testów),
 * druk kart z wolnymi kodami (PDF z serwera, 4 karty na A4). Zwalnianie miejsc i wymiana kodów tylko w adminie (Q3).
 * Token idzie do API w nagłówku „Authorization: Firma …”, nie w adresie zapytania.
 */
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import logo from "@/assets/staplero-white-cropped.svg";
import { useLanguage } from "@/contexts/LanguageContext";
import type { Language } from "@/i18n/translations";
import { FIRMA, LANG_IN, tr } from "@/i18n/firmen.i18n";
import "./firmen.css";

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

const Ic = ({ d }: { d: string }) => <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const PRINT = "M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z";
const COPY = "M9 9h11v11H9zM5 15H4V4h11v1";
function StatusMark({ s, label }: { s: Status; label: string }) {
    const icon = s === "done"
        ? <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7.5" fill="currentColor" /><path d="m4.8 8.3 2.1 2.1 4.3-4.6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        : s === "in_progress"
            ? <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.8" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M8 1.2a6.8 6.8 0 0 1 0 13.6z" fill="currentColor" /></svg>
            : s === "not_started"
                ? <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.6 2.2" /></svg>
                : null;
    return <span className={`fz-st ${s}`}>{icon}{label}</span>;
}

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

    const top = (name?: string) => <header className="fz-top">
        <img src={logo} alt="STAPLERO" width={84} height={30} />
        <span className="fz-where">{T("area")}</span>
        <span className="fz-sp" />
        {name && <div className="fz-me"><span>{name}</span><span className="fz-av" aria-hidden="true">{name.split(" ").map(x => x[0]).join("").slice(0, 2).toUpperCase()}</span></div>}
    </header>;

    if (fail) {
        const [h, p] = fail.code === "INACTIVE" ? [T("offTitle"), T("offText")]
            : fail.code === "EXPIRED" ? [T("expTitle"), T("expText", { date: fail.validTo ? fmt(fail.validTo, lang) : "" })]
                : [T("badTitle"), T("badText")];
        return <div className="fz" lang={lang}>{top()}
            <main className="fz-page"><section className="fz-card fz-msg" role="alert">
                {fail.name && <p>{fail.name}</p>}
                <h1>{h}</h1><p>{p}</p>
                <p><a href="mailto:info@staplero.de">info@staplero.de</a></p>
            </section></main></div>;
    }
    if (!data) return <div className="fz" aria-busy="true">{top()}
        <main className="fz-page"><span className="fz-sk" style={{ height: 40, width: "50%" }} /><span className="fz-sk" style={{ height: 120 }} /><span className="fz-sk" style={{ height: 320 }} /></main></div>;

    const c = data.company;
    const contact = `${c.contact.firstName} ${c.contact.lastName}`.trim();
    const course = c.course[lang] || c.course.de || Object.values(c.course)[0] || "";
    const today = todayYmd();
    const left = daysBetween(today, c.validTo);
    const planned = c.state === "planned";
    const rows = data.seats.filter(s => filter === "all" || s.status === filter);
    const FILTERS: ["all" | Status, string][] = [["all", T("all")], ["free", T("st_free")], ["not_started", T("st_not_started")], ["in_progress", T("st_in_progress")], ["done", T("st_done")]];

    return <div className="fz" lang={lang}>
        {top(contact)}
        <main className="fz-page">
            <div className="fz-hello"><h1>{c.name}</h1><p>{T("hello", { name: contact })}</p></div>

            <section className="fz-card fz-facts" aria-label={T("course")}>
                <div><span className="l">{T("course")}</span><b>{course}</b>
                    {c.courseLanguages.length > 0 && <span className="s">{T("languages", { list: c.courseLanguages.map(l => LANG_IN[lang][l] || l).join(", ") })}</span>}</div>
                <div><span className="l">{T("validity")}</span><b>{T("range", { a: fmt(c.validFrom, lang), b: fmt(c.validTo, lang) })}</b>
                    <span className="s">{planned ? T("startsIn", { date: fmt(c.validFrom, lang) }) : left > 0 ? T("daysLeft", { n: left }) : T("lastDay")}</span></div>
                <div><span className="l">{T("seats")}</span><b>{T("freeOf", { a: counts.free, b: counts.all })}</b>
                    <div className="fz-meter" role="img" aria-label={[T("legDone", { n: counts.done }), T("legRun", { n: counts.in_progress }), T("legNew", { n: counts.not_started }), T("legFree", { n: counts.free })].join(", ")}>
                        <i className="a" style={{ flex: counts.done }} /><i className="b" style={{ flex: counts.in_progress }} /><i className="n" style={{ flex: counts.not_started }} /><i className="c" style={{ flex: counts.free }} />
                    </div>
                    <div className="fz-leg">
                        <span><i style={{ background: "var(--ok)" }} />{T("legDone", { n: counts.done })}</span>
                        <span><i style={{ background: "var(--o)" }} />{T("legRun", { n: counts.in_progress })}</span>
                        <span><i style={{ background: "#8f96a1" }} />{T("legNew", { n: counts.not_started })}</span>
                        <span><i style={{ background: "#c7ccd3" }} />{T("legFree", { n: counts.free })}</span>
                    </div></div>
            </section>

            <section className="fz-card">
                <div className="fz-hd"><h2>{T("howTitle")}</h2></div>
                <ol className="fz-how">
                    <li><span className="n">1</span><div><b>{T("how1t")}</b><span>{T("how1")}</span></div></li>
                    <li><span className="n">2</span><div><b>{T("how2t")}</b><span>{T("how2")}</span></div></li>
                    <li><span className="n">3</span><div><b>{T("how3t")}</b><span>{T("how3")}</span></div></li>
                </ol>
            </section>

            <section className="fz-card">
                <div className="fz-hd"><h2>{T("codes")}</h2>
                    <div className="fz-filter" role="group" aria-label={T("filter")}>
                        {FILTERS.map(([k, label]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label}<small>{counts[k]}</small></button>)}
                    </div>
                    <button type="button" className="fz-btn p" disabled={!counts.free || !!busy} aria-busy={busy === "all" || undefined} onClick={() => pdf()}><Ic d={PRINT} />{T("printAll", { n: counts.free })}</button>
                </div>
                <ul className="fz-codes">
                    {rows.length === 0 && <li className="none">{T("empty")}</li>}
                    {rows.map(s => <li key={s.id} className={s.status === "free" ? "" : "used"}>
                        <span className="fz-code">{s.code}</span>
                        <StatusMark s={s.status} label={T(`st_${s.status}` as keyof typeof FIRMA)} />
                        <span className="t">{s.status === "free" ? <span>{T("notGiven")}</span>
                            : <><b>{`${s.firstName} ${s.lastName}`.trim()}</b>{s.startedAt && <span>{T("started", { date: fmt(s.startedAt, lang) })}</span>}</>}</span>
                        <span className="a">{s.status === "free" && <>
                            <button type="button" className="fz-btn o s" onClick={() => copy(s.code)} aria-label={`${T("copy")} ${s.code}`}><Ic d={COPY} />{T("copy")}</button>
                            <button type="button" className="fz-btn o s" disabled={!!busy} aria-busy={busy === s.id || undefined} onClick={() => pdf(s.id)} aria-label={`${T("printOne")} ${s.code}`}><Ic d={PRINT} />{T("printOne")}</button>
                        </>}</span>
                    </li>)}
                </ul>
                <div className="fz-ft"><span>{T("more")}</span>
                    <a href={`mailto:info@staplero.de?subject=${encodeURIComponent(T("moreSubject", { company: c.name }))}`}>{T("moreLink")}</a></div>
            </section>
            <p className="fz-help">{T("privacy")}</p>
            <p className="fz-help">{T("help")} <a href="mailto:info@staplero.de">info@staplero.de</a></p>
        </main>
        {toast && <div className="fz-toast" role="status">{toast}</div>}
    </div>;
}
