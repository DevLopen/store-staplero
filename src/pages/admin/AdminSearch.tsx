/**
 * Globale Suche im Admin (Strg+K / ⌘K): springt zu einem Bereich oder zu einem Treffer in Bestellungen, Teilnehmern,
 * Terminen, Produkten, Standorten, Benutzern und Zertifikaten. Nutzt nur vorhandene Admin-Endpunkte (deren ?search=).
 * Ein Treffer öffnet den Bereich und trägt den Suchbegriff dort ins Suchfeld ein (Übergabe: adminUi.useSearchHandoff).
 * Aussehen wie in der Koncepcja: Glas, Bereiche als Umschalter, „Zuletzt geöffnet”, Treffer unterstrichen, Kurzbefehle unten.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import type { AdminSection } from "./AdminShell";
import { handOffSearch } from "./adminUi";

type NavEntry = { id: AdminSection; label: string; icon: string; href: string };
type Hit = { key: string; group: string; title: string; sub?: string; icon: string; section: AdminSection; href: string; term?: string; tag?: string };

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const SEARCH_D = "M4 11a7 7 0 1 0 14 0a7 7 0 1 0-14 0m16 9-3.5-3.5";
const CAL_D = "M6 5h12a2.5 2.5 0 0 1 2.5 2.5v10A2.5 2.5 0 0 1 18 20H6a2.5 2.5 0 0 1-2.5-2.5v-10A2.5 2.5 0 0 1 6 5zM3.5 10h17M8 3v4M16 3v4";
const CLOCK_D = "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7.5V12l3 2";
const SCOPES = ["Alle", "Bestellungen", "Firmen", "Teilnehmer", "Termine", "Produkte", "Benutzer", "Zertifikate", "Bereiche"] as const;
type Scope = typeof SCOPES[number];
const SCOPE_GROUPS: Record<Scope, string[]> = {
    Alle: [], Bestellungen: ["Bestellungen"], Firmen: ["Firmen"], Teilnehmer: ["Teilnehmer"], Termine: ["Termine", "Standorte"], Produkte: ["Produkte"],
    Benutzer: ["Benutzer"], Zertifikate: ["Zertifikate"], Bereiche: ["Bereiche", "Fragenkatalog"],
};
const LANG: Record<string, string> = { de: "Deutsch", en: "Englisch", pl: "Polnisch", uk: "Ukrainisch", ru: "Russisch", tr: "Türkisch", ar: "Arabisch" };
const RECENT = "adm-search-recent";
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const date = (s?: string) => (s ? new Date(s).toLocaleDateString("de-DE", { day: "numeric", month: "numeric", year: "numeric" }) : "");
const longDate = (s: string) => new Date(s).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
const KEY = isMac ? "⌘ K" : "Strg K";

async function get(path: string, signal: AbortSignal) {
    const r = await fetch(`${API}${path}`, { signal, headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
    return r.ok ? r.json() : null;
}
const readRecent = (): Hit[] => { try { return JSON.parse(localStorage.getItem(RECENT) || "[]"); } catch { return []; } };

/** Podkreślenie trafionego fragmentu (bez koloru tła). */
function Mark({ text, term }: { text: string; term: string }) {
    if (!term) return <>{text}</>;
    const parts = text.split(new RegExp(`(${esc(term)})`, "ig"));
    return <>{parts.map((p, i) => (p.toLowerCase() === term.toLowerCase() ? <mark key={i}>{p}</mark> : <span key={i}>{p}</span>))}</>;
}

export default function AdminSearch({ nav, onSelect, open, setOpen }: {
    nav: NavEntry[]; onSelect?: (s: AdminSection) => void; open: boolean; setOpen: (v: boolean | ((o: boolean) => boolean)) => void;
}) {
    const [q, setQ] = useState("");
    const [scope, setScope] = useState<Scope>("Alle");
    const [remote, setRemote] = useState<Hit[]>([]);
    const [busy, setBusy] = useState(false);
    const [cur, setCur] = useState(0);
    const [recent, setRecent] = useState<Hit[]>(readRecent);
    const input = useRef<HTMLInputElement>(null);
    const list = useRef<HTMLDivElement>(null);
    const fixed = useRef<{ products: any[]; places: any[] } | null>(null);
    const go = useNavigate();
    const by = (id: AdminSection) => nav.find(n => n.id === id)!;

    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(o => !o); }
        };
        window.addEventListener("keydown", key);
        return () => window.removeEventListener("keydown", key);
    }, [setOpen]);
    useLayoutEffect(() => {
        if (!open) return;
        setQ(""); setRemote([]); setCur(0); setScope("Alle"); setRecent(readRecent());
        input.current?.focus();
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => { document.body.style.overflow = prev; };
    }, [open]);

    const term = q.trim();
    useEffect(() => {
        if (!open || term.length < 2) { setRemote([]); setBusy(false); return; }
        const ac = new AbortController();
        setBusy(true);
        const t = window.setTimeout(async () => {
            const s = encodeURIComponent(esc(term));
            const safe = (p: Promise<any>) => p.catch(() => null);
            if (!fixed.current) {
                const [p, l] = await Promise.all([safe(get("/products", ac.signal)), safe(get("/locations/admin/all", ac.signal))]);
                if (ac.signal.aborted) return;
                fixed.current = { products: p?.products || [], places: Array.isArray(l) ? l : [] };
            }
            const [o, pa, u, c, fi] = await Promise.all([
                safe(get(`/orders?limit=5&search=${s}`, ac.signal)),
                safe(get(`/admin/practical-courses/participants/all?limit=5&search=${s}`, ac.signal)),
                safe(get(`/auth/users?limit=5&search=${s}`, ac.signal)),
                safe(get(`/certificates/admin/all?limit=5&search=${s}`, ac.signal)),
                safe(get(`/firmen/admin?search=${encodeURIComponent(term)}`, ac.signal)),
            ]);
            if (ac.signal.aborted) return;
            const low = term.toLowerCase();
            const hits: Hit[] = [];
            const add = (section: AdminSection, group: string, key: string, title: string, sub: string, t?: string, tag?: string, icon?: string) => {
                const n = by(section);
                hits.push({ key: `${group}-${key}`, group, title, sub, icon: icon || n.icon, section, href: n.href, term: t, tag });
            };
            (o?.orders || []).forEach((x: any) => add("orders", "Bestellungen", x._id, `#${x.orderNumber}`,
                [x.userName, x.userEmail, date(x.createdAt)].filter(Boolean).join(" · "), x.orderNumber));
            // Firmen: Treffer öffnet die Firma direkt im Panel rechts (/admin?firma=…#firmen)
            (fi?.companies || []).slice(0, 5).forEach((x: any) => hits.push({
                key: `Firmen-${x.id}`, group: "Firmen", title: x.name, icon: by("firmen").icon, section: "firmen", href: `/admin?firma=${x.id}#firmen`,
                sub: [x.contactName, `${x.used} von ${x.seats} Plätzen belegt`, x.invoiceNumber].filter(Boolean).join(" · "),
                tag: x.state === "active" ? "Aktiv" : x.state === "planned" ? "Geplant" : x.state === "expired" ? "Abgelaufen" : "Inaktiv",
            }));
            (pa?.participants || []).forEach((x: any) => add("participants", "Teilnehmer", x._id, x.userName || x.userEmail,
                [x.userEmail, x.locationName, date(x.startDate)].filter(Boolean).join(" · "), x.userEmail || x.userName));
            // Termine aus den Standorten (kommende), gesucht nach Datum, Monat, Stadt und Sprache
            const today = new Date().toISOString().slice(0, 10);
            fixed.current.places.forEach(pl => (pl.activeDates || pl.dates || []).filter((d: any) => (d.endDate || d.startDate) >= today).forEach((d: any) => {
                const langs = (d.languages || []).map((l: string) => LANG[l] || l.toUpperCase());
                const hay = `${date(d.startDate)} ${longDate(d.startDate)} ${pl.city} ${langs.join(" ")}`.toLowerCase();
                if (hay.includes(low)) add("locations", "Termine", `${pl._id}-${d.id}`, `${longDate(d.startDate)}${d.endDate && d.endDate !== d.startDate ? " bis " + date(d.endDate) : ""}`,
                    [pl.city, d.time, langs.join(", ")].filter(Boolean).join(" · "), undefined, d.availableSpots > 0 ? `${d.availableSpots} frei` : "ausgebucht", CAL_D);
            }));
            fixed.current.products.filter(x => [x.slug, ...Object.values(x.title || {})].some(v => String(v).toLowerCase().includes(low))).slice(0, 5)
                .forEach(x => add("products", "Produkte", x._id, x.title?.de || x.slug, `/schulungen/${x.slug}`, undefined, x.status === "active" ? "Aktiv" : "Entwurf"));
            fixed.current.places.filter(x => `${x.city} ${x.address}`.toLowerCase().includes(low)).slice(0, 5)
                .forEach(x => add("locations", "Standorte", x._id, x.city, x.address));
            (u?.users || []).forEach((x: any) => add("users", "Benutzer", x.id || x._id, x.name || x.email, x.email, x.email));
            (c?.certificates || []).forEach((x: any) => add("certificates", "Zertifikate", x._id, x.verificationCode,
                [x.userName, x.courseName].filter(Boolean).join(" · "), x.verificationCode));
            // pro Gruppe höchstens 5 Termine
            const per: Record<string, number> = {};
            setRemote(hits.filter(h => (per[h.group] = (per[h.group] || 0) + 1) <= 5)); setBusy(false);
        }, 220);
        return () => { clearTimeout(t); ac.abort(); };
    }, [term, open]); // eslint-disable-line react-hooks/exhaustive-deps

    const hits = useMemo<Hit[]>(() => {
        const low = term.toLowerCase();
        const areas: Hit[] = nav.filter(n => !low || n.label.toLowerCase().includes(low))
            .map(n => ({ key: `nav-${n.id}`, group: "Bereiche", title: n.label, sub: "Bereich öffnen", icon: n.icon, section: n.id, href: n.href }));
        const extra: Hit[] = term.length >= 2 && !busy ? [{ key: "fragen-q", group: "Fragenkatalog", title: `„${term}“ im Fragenkatalog suchen`, icon: by("fragen").icon, section: "fragen", href: by("fragen").href, term }] : [];
        const last = !term ? recent.map(r => ({ ...r, key: `recent-${r.key}`, group: "Zuletzt geöffnet" })) : [];
        const all = term ? [...remote, ...areas, ...extra] : [...last, ...areas];
        if (scope === "Alle") return all;
        const groups = SCOPE_GROUPS[scope];
        return all.filter(h => groups.includes(h.group) || (h.group === "Zuletzt geöffnet" && recent.some(r => `recent-${r.key}` === h.key && groups.includes(r.group))));
    }, [term, remote, nav, busy, scope, recent]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { setCur(0); }, [term, scope]);
    useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [cur]);

    const pick = (h: Hit) => {
        setOpen(false);
        if (h.group !== "Bereiche" && h.group !== "Zuletzt geöffnet") {
            const keep = { ...h, key: h.key.replace(/^recent-/, "") };
            const next = [keep, ...readRecent().filter(r => r.key !== keep.key)].slice(0, 5);
            try { localStorage.setItem(RECENT, JSON.stringify(next)); } catch { /* voll */ }
        }
        if (h.term) handOffSearch(h.section, h.term);
        if (onSelect && h.href.startsWith("/admin#")) onSelect(h.section); else go(h.href);
    };
    const onKey = (e: React.KeyboardEvent) => {
        if (e.key === "ArrowDown") { e.preventDefault(); setCur(c => Math.min(c + 1, hits.length - 1)); }
        else if (e.key === "ArrowUp") { e.preventDefault(); setCur(c => Math.max(c - 1, 0)); }
        else if (e.key === "Enter" && hits[cur]) { e.preventDefault(); pick(hits[cur]); }
        else if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
        else if (e.key === "Tab" && !e.shiftKey && document.activeElement === input.current) {
            // Tab wechselt den Bereich der Suche
            e.preventDefault(); setScope(s => SCOPES[(SCOPES.indexOf(s) + 1) % SCOPES.length]);
        }
    };

    return <>
        <button type="button" className="adm-search" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">
            <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={SEARCH_D} /></svg>
            <span>Suchen</span><kbd>{KEY}</kbd>
        </button>
        {open && createPortal(<div className="adm-cmd-scrim" onMouseDown={e => { if (e.target === e.currentTarget) setOpen(false); }}>
            <div className="adm-cmd" role="dialog" aria-modal="true" aria-label="Suche" onKeyDown={onKey}>
                <div className="adm-cmd-in">
                    <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={SEARCH_D} /></svg>
                    <input ref={input} autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Bereich, Bestellnummer, Name, E-Mail oder Datum" autoComplete="off" spellCheck={false}
                        role="combobox" aria-expanded="true" aria-controls="adm-cmd-list" aria-label="Suchbegriff" aria-activedescendant={hits[cur] ? `adm-cmd-${hits[cur].key}` : undefined} />
                    <button type="button" className="adm-cmd-x" onClick={() => setOpen(false)}>Schließen</button>
                </div>
                <div className="adm-cmd-scope" role="group" aria-label="Suchbereich">
                    {SCOPES.map(s => <button key={s} type="button" aria-pressed={scope === s} onClick={() => { setScope(s); input.current?.focus(); }}>{s}</button>)}
                </div>
                <div className="adm-cmd-list" id="adm-cmd-list" role="listbox" ref={list}>
                    {hits.map((h, i) => <div key={h.key}>
                        {(i === 0 || hits[i - 1].group !== h.group) && <div className="adm-cmd-g">{h.group}</div>}
                        <button type="button" role="option" id={`adm-cmd-${h.key}`} aria-selected={i === cur} className="adm-cmd-row" onMouseMove={() => setCur(i)} onClick={() => pick(h)}>
                            <span className="adm-cmd-pic"><svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={h.group === "Zuletzt geöffnet" && !h.icon ? CLOCK_D : h.icon} /></svg></span>
                            <span className="adm-cmd-t"><b><Mark text={h.title} term={term} /></b>{h.sub && <small><Mark text={h.sub} term={term} /></small>}</span>
                            {h.tag && <span className="adm-cmd-tag">{h.tag}</span>}
                        </button>
                    </div>)}
                    {!hits.length && <p className="adm-cmd-none">{busy ? "Suche läuft …" : term ? `Keine Treffer für „${term}“ in ${scope === "Alle" ? "allen Bereichen" : scope}.` : "Noch nichts geöffnet."}</p>}
                    {busy && hits.length > 0 && <p className="adm-cmd-none">Suche läuft …</p>}
                </div>
                <div className="adm-cmd-f">
                    <span><kbd>↑</kbd><kbd>↓</kbd>auswählen</span><span><kbd>Enter</kbd>öffnen</span><span><kbd>Tab</kbd>Bereich</span><span><kbd>Esc</kbd>schließen</span>
                    <span className="adm-cmd-f-r">Treffer übernehmen den Suchbegriff</span>
                </div>
            </div>
        </div>, document.body)}
    </>;
}
