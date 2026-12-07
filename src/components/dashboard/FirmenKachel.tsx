/**
 * Kafelek „Firmenbereich” w koncie (/dashboard, Übersicht), decyzja właściciela 7.12.2026.
 * Firmy połączone z kontem osoby kontaktowej (GET /api/firmen/meine). Zablokowany link albo wyłączona firma:
 * firmy nie ma na liście (kafelek znika). Po terminie: stan „Abgelaufen” bez wejścia.
 * Wejście do panelu przez sesję konta: /firma/konto/:id.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Language } from "@/i18n/translations";
import { FIRMA, tr } from "@/i18n/firmen.i18n";
import { getToken } from "@/utils/auth";
import "@/styles/staplero/firma-konto.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
type Firma = { id: string; name: string; course: Record<string, string>; state: "active" | "planned" | "expired"; validFrom: string; validTo: string; seats: number; used: number };
const LOCALE: Record<Language, string> = { de: "de-DE", en: "en-GB", pl: "pl-PL", uk: "uk-UA" };
const fmt = (s: string, l: Language) => new Date(`${s}T12:00:00`).toLocaleDateString(LOCALE[l] || "de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
// stan słowem i kolorem jak reszta konta: aktywny turkus, planowany szary, po terminie pomarańczowy
const STAND = { active: ["laeuft", "stActive"], planned: ["gebucht", "stPlanned"], expired: ["offen", "stExpired"] } as const;

export default function FirmenKachel({ lang }: { lang: Language }) {
    const [list, setList] = useState<Firma[]>([]);
    const T = (k: keyof typeof FIRMA, v: Record<string, string | number> = {}) => tr(FIRMA, k, lang, v);

    useEffect(() => {
        let off = false;
        const tk = getToken();
        if (!tk) return;
        fetch(`${API}/firmen/meine`, { headers: { Authorization: `Bearer ${tk}` } })
            .then(r => (r.ok ? r.json() : { companies: [] }))
            .then(d => { if (!off) setList(Array.isArray(d.companies) ? d.companies : []); })
            .catch(() => undefined);
        return () => { off = true; };
    }, []);

    if (!list.length) return null;
    return <>{list.map(f => {
        const [stand, label] = STAND[f.state] ?? STAND.active;
        const course = f.course[lang] || f.course.de || Object.values(f.course)[0] || "";
        return (
            <section key={f.id} className="blatt b-weiter b-firma" aria-labelledby={`firma-${f.id}`}>
                <div>
                    <div className="b-firma-kopf"><h2 id={`firma-${f.id}`}>{f.name}</h2><em data-stand={stand}>{T(label)}</em></div>
                    <p className="k-hilfe">{T("area")} · {course ? `${course} · ` : ""}{T("range", { a: fmt(f.validFrom, lang), b: fmt(f.validTo, lang) })} · {T("tileSeats", { a: f.used, b: f.seats })}</p>
                    {f.state === "expired" && <p className="k-hilfe">{T("expText", { date: fmt(f.validTo, lang) })}</p>}
                </div>
                {f.state !== "expired" && <Link className="knopf knopf-signal" to={`/firma/konto/${encodeURIComponent(f.id)}`}>{T("tileOpen")}</Link>}
            </section>
        );
    })}</>;
}
